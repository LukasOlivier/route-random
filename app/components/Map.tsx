"use client";

import { useShallow } from "zustand/react/shallow";

import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvent,
  Polyline,
} from "react-leaflet";
import { LatLngTuple } from "leaflet";
import { useEffect, useRef, useMemo, useState } from "react";
import * as L from "leaflet";
import { useTranslations } from "next-intl";
import { useLocationStore } from "../../stores/store";
import { useRouteGeneration } from "../hooks/useRouteGeneration";
import {
  mapDefaults,
  userLocationIcon,
  createNumberedWaypointIcon,
  normalizeToLatLngTuple,
} from "../utils/mapUtils";
import { buildRouteArrows } from "../utils/routeArrows";
import { getRouteSegmentsWithOverlaps } from "../utils/routeAnalysis";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";
import MapLoadingOverlay from "./MapLoadingOverlay";
import { useRouteFormStore } from "../../stores";

const FOLLOW_FLIGHT_SECONDS = 1;
const MIN_FOLLOW_DISTANCE_METERS = 10;

/** Flies to the chosen location when it changes. */
function MapUpdater({ center: [lat, lng] }: { center: LatLngTuple }) {
  const map = useMap();
  const previousRef = useRef<LatLngTuple>([lat, lng]);

  useEffect(() => {
    const [previousLat, previousLng] = previousRef.current;
    if (previousLat === lat && previousLng === lng) return;

    previousRef.current = [lat, lng];
    // The position being tracked matters more than, say, an adjusted start.
    if (useLocationStore.getState().isFollowingLocation) return;
    map.flyTo([lat, lng], mapDefaults.zoom, { animate: true, duration: 2.0 });
  }, [map, lat, lng]);

  return null;
}

/** Moves along with the tracked position until the user drags the map. */
function LocationFollower() {
  const map = useMap();
  const { trackedLocation, isFollowingLocation, setFollowingLocation } =
    useLocationStore(
      useShallow((state) => ({
        trackedLocation: state.trackedLocation,
        isFollowingLocation: state.isFollowingLocation,
        setFollowingLocation: state.setFollowingLocation,
      })),
    );
  const centeredOnRef = useRef<LatLngTuple | null>(null);
  const flightEndsAtRef = useRef(0);

  useMapEvent("dragstart", () => setFollowingLocation(false));

  useEffect(() => {
    if (!isFollowingLocation || !trackedLocation) {
      centeredOnRef.current = null;
      return;
    }

    if (!centeredOnRef.current) {
      const zoom = Math.max(map.getZoom(), mapDefaults.zoom);
      map.flyTo(trackedLocation, zoom, { duration: FOLLOW_FLIGHT_SECONDS });
      flightEndsAtRef.current = Date.now() + FOLLOW_FLIGHT_SECONDS * 1000;
    } else if (
      // Moving the map now would cut the flight short, before it has zoomed in.
      Date.now() < flightEndsAtRef.current ||
      map.distance(centeredOnRef.current, trackedLocation) <
        MIN_FOLLOW_DISTANCE_METERS
    ) {
      return;
    } else {
      map.panTo(trackedLocation);
    }
    centeredOnRef.current = trackedLocation;
  }, [map, trackedLocation, isFollowingLocation]);

  return null;
}

/** Arrows along the route, redrawn per zoom level to keep their size. */
function RouteArrows({ coordinates }: { coordinates: [number, number][] }) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvent("zoomend", () => setZoom(map.getZoom()));

  const arrows = useMemo(
    () =>
      buildRouteArrows(
        coordinates.map(([lng, lat]) => map.project([lat, lng], zoom)),
      ).map((arrow) => arrow.map(({ x, y }) => map.unproject([x, y], zoom))),
    [map, coordinates, zoom],
  );

  return (
    <Polyline
      positions={arrows}
      color="#1e3a8a"
      weight={3}
      interactive={false}
    />
  );
}

function RouteFitter() {
  const map = useMap();
  const { generatedRoute, loopCount, setFollowingLocation } = useLocationStore(
    useShallow((state) => ({
      generatedRoute: state.generatedRoute,
      loopCount: state.loopCount,
      setFollowingLocation: state.setFollowingLocation,
    })),
  );
  // Adjusting a loop keeps the view; a different loop has to be fitted again.
  const fittedLoopRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      generatedRoute?.coordinates?.length &&
      fittedLoopRef.current !== loopCount
    ) {
      const bounds = L.latLngBounds(
        generatedRoute.coordinates.map(
          ([lng, lat]) => [lat, lng] as LatLngTuple,
        ),
      );
      map.fitBounds(bounds, { padding: [50, 50], animate: true });
      // Let the user look at the whole route first.
      setFollowingLocation(false);
      fittedLoopRef.current = loopCount;
    }
    if (!generatedRoute) {
      fittedLoopRef.current = null;
    }
  }, [map, generatedRoute, loopCount, setFollowingLocation]);

  return null;
}

function MapClickHandler() {
  const { setStartLocation, generatedRoute } = useLocationStore(
    useShallow((state) => ({
      setStartLocation: state.setStartLocation,
      generatedRoute: state.generatedRoute,
    })),
  );
  useMapEvent("click", (e) => {
    if (generatedRoute) {
      return;
    }

    const { lat, lng } = e.latlng;
    const newLocation: [number, number] = [lat, lng];
    setStartLocation(newLocation);
  });
  return null;
}

const Map = () => {
  const t = useTranslations("Map");
  const {
    startLocation,
    isStartLocationFromStorage,
    userLocation,
    trackedLocation,
    generatedRoute,
    isRouteAccepted,
    isSavingRoute,
    updateWaypoint,
  } = useLocationStore(
    useShallow((state) => ({
      startLocation: state.startLocation,
      isStartLocationFromStorage: state.isStartLocationFromStorage,
      userLocation: state.userLocation,
      trackedLocation: state.trackedLocation,
      generatedRoute: state.generatedRoute,
      isRouteAccepted: state.isRouteAccepted,
      isSavingRoute: state.isSavingRoute,
      updateWaypoint: state.updateWaypoint,
    })),
  );
  const isGeneratingRoute = useRouteFormStore((s) => s.isGeneratingRoute);
  const { regenerateRouteFromWaypoints } = useRouteGeneration();
  const markerRef = useRef<L.Marker>(null);

  useEffect(() => {
    if (markerRef.current && startLocation && !isStartLocationFromStorage) {
      const marker = markerRef.current;

      if (isRouteAccepted) {
        marker.closePopup();
        return;
      }

      const popupContent = `<b>${t("startLocation")}</b>`;

      marker.bindPopup(popupContent).openPopup();
    }
  }, [
    startLocation,
    isStartLocationFromStorage,
    generatedRoute,
    isRouteAccepted,
    t,
  ]);

  const mapCenter = normalizeToLatLngTuple(
    userLocation || startLocation || mapDefaults.defaultPosition,
  );

  const handleWaypointDrag = async (index: number, newPosition: L.LatLng) => {
    const newPos: [number, number] = [newPosition.lat, newPosition.lng];
    if (!generatedRoute?.waypoints) return;

    const previousPos = generatedRoute.waypoints[index];
    const updatedWaypoints = [...generatedRoute.waypoints];
    updatedWaypoints[index] = newPos;
    updateWaypoint(index, newPos);

    // Without a new route, the marker belongs back on the line.
    if (!(await regenerateRouteFromWaypoints(updatedWaypoints))) {
      updateWaypoint(index, previousPos);
    }
  };

  const routeSegments = useMemo(
    () =>
      generatedRoute
        ? getRouteSegmentsWithOverlaps(generatedRoute.coordinates)
        : null,
    [generatedRoute],
  );

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={mapCenter}
        zoom={mapDefaults.zoom}
        zoomControl={true}
        scrollWheelZoom={true}
        rotate={true}
        touchRotate={true}
        rotateControl={true}
        style={{
          height: "100%",
          width: "100%",
        }}
      >
        <MapUpdater center={mapCenter} />
        <LocationFollower />
        <RouteFitter />
        <MapClickHandler />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {startLocation && !isStartLocationFromStorage && (
          <Marker
            position={startLocation}
            icon={createNumberedWaypointIcon(1)}
            ref={markerRef}
          ></Marker>
        )}

        {trackedLocation && (
          <Marker
            position={trackedLocation}
            icon={userLocationIcon}
            interactive={false}
          />
        )}

        {routeSegments && (
          <>
            <Polyline
              positions={routeSegments.normalSegments}
              color="#3388ff"
              weight={4}
              opacity={0.8}
            />
            <Polyline
              positions={routeSegments.overlappingSegments}
              color="#ff0000"
              weight={5}
              opacity={0.9}
            />
            <RouteArrows coordinates={generatedRoute!.coordinates} />
          </>
        )}

        {generatedRoute?.waypoints &&
          generatedRoute.waypoints.slice(1, -1).map((waypoint, index) => (
            <Marker
              key={`waypoint-${index}`}
              position={waypoint}
              icon={createNumberedWaypointIcon(index + 2)}
              draggable={
                !isRouteAccepted && !isSavingRoute && !isGeneratingRoute
              }
              eventHandlers={{
                dragend: (e) => {
                  const marker = e.target;
                  const position = marker.getLatLng();
                  handleWaypointDrag(index + 1, position);
                },
              }}
            />
          ))}
      </MapContainer>

      <MapLoadingOverlay isVisible={isGeneratingRoute} />
    </div>
  );
};

export default Map;
