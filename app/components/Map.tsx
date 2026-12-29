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
import { useEffect, useRef, useMemo } from "react";
import * as L from "leaflet";
import { useTranslations } from "next-intl";
import { useLocationStore } from "../../stores/store";
import { useRouteGeneration } from "../hooks/useRouteGeneration";
import {
  mapDefaults,
  userLocationIcon,
  createNumberedWaypointIcon,
  normalizeToLatLngTuple,
  shouldRecenterMap,
} from "../utils/mapUtils";
import { getRouteSegmentsWithOverlaps } from "../utils/routeAnalysis";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";
import MapLoadingOverlay from "./MapLoadingOverlay";
import { useRouteFormStore } from "../../stores";

const MapUpdater = ({
  center,
  isTracking,
}: {
  center: LatLngTuple;
  isTracking: boolean;
}) => {
  const map = useMap();
  const prevCenterRef = useRef<LatLngTuple | null>(null);
  const isTrackingRef = useRef<boolean>(false);

  useEffect(() => {
    if (prevCenterRef.current === null) {
      prevCenterRef.current = [map.getCenter().lat, map.getCenter().lng];
    }

    const prevCenter = prevCenterRef.current;
    const wasTracking = isTrackingRef.current;

    if (shouldRecenterMap(prevCenter, center, isTracking, wasTracking)) {
      map.flyTo(center, mapDefaults.zoom, { animate: true, duration: 2.0 });
      prevCenterRef.current = center;
    }

    isTrackingRef.current = isTracking;
  }, [map, center, isTracking]);

  return null;
};

function RouteFitter() {
  const map = useMap();
  const { generatedRoute, loopCount } = useLocationStore(
    useShallow((state) => ({
      generatedRoute: state.generatedRoute,
      loopCount: state.loopCount,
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
      fittedLoopRef.current = loopCount;
    }
    if (!generatedRoute) {
      fittedLoopRef.current = null;
    }
  }, [map, generatedRoute, loopCount]);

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
    generatedRoute,
    isRouteAccepted,
    isSavingRoute,
    isTrackingLocation,
    updateWaypoint,
  } = useLocationStore(
    useShallow((state) => ({
      startLocation: state.startLocation,
      isStartLocationFromStorage: state.isStartLocationFromStorage,
      userLocation: state.userLocation,
      generatedRoute: state.generatedRoute,
      isRouteAccepted: state.isRouteAccepted,
      isSavingRoute: state.isSavingRoute,
      isTrackingLocation: state.isTrackingLocation,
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
    (isTrackingLocation && userLocation) ||
      userLocation ||
      startLocation ||
      mapDefaults.defaultPosition,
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
        <MapUpdater center={mapCenter} isTracking={isTrackingLocation} />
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

        {isTrackingLocation && userLocation && (
          <Marker position={userLocation} icon={userLocationIcon}></Marker>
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
