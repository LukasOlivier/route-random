import RouteActions from "./RouteActions";

export default function MobileBottomBar() {
  return (
    <div className="absolute bottom-5 left-0 right-0 z-9999 lg:hidden p-4">
      <div className="w-full max-w-sm mx-auto">
        <RouteActions source="mobile-bar" />
      </div>
    </div>
  );
}
