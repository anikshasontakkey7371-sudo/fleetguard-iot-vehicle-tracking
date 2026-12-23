import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function LeafletMap({
  vehicles = [],
  geofences = [],
  routePoints = [],
  selectedVehicleId = null,
  height = '480px',
  onSelectVehicle = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const geofenceLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const hasCenteredRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [37.7749, -122.4194],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    geofenceLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update vehicles
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const validCoords = [];

    vehicles.forEach((v) => {
      if (v.last_lat == null || v.last_lng == null) return;
      const latLng = [v.last_lat, v.last_lng];
      validCoords.push(latLng);

      const isSelected = v.id === selectedVehicleId;
      const color =
        v.status === 'alert'
          ? '#ef4444'
          : v.status === 'online'
          ? '#10b981'
          : '#64748b';

      const icon = L.divIcon({
        className: 'custom-vehicle-marker',
        html: `
          <div style="
            width: ${isSelected ? 22 : 16}px;
            height: ${isSelected ? 22 : 16}px;
            border-radius: 50%;
            background: ${color};
            border: 3px solid ${isSelected ? '#38bdf8' : '#0f172a'};
            box-shadow: 0 0 ${isSelected ? '16px' : '10px'} ${color};
          "></div>
        `,
        iconSize: [isSelected ? 22 : 16, isSelected ? 22 : 16],
        iconAnchor: [isSelected ? 11 : 8, isSelected ? 11 : 8],
      });

      const marker = L.marker(latLng, { icon });
      marker.bindPopup(`
        <div style="min-width:190px;font-size:12px;line-height:1.5">
          <div style="font-weight:700;font-size:13px;margin-bottom:4px">${v.name}</div>
          <div style="color:#94a3b8">${v.registration_number} &bull; ${v.device_id}</div>
          <div style="margin-top:6px">
            Status: <strong style="color:${color}">${v.status.toUpperCase()}</strong><br/>
            Speed: <strong>${Number(v.last_speed || 0).toFixed(1)} km/h</strong><br/>
            Security: <strong>${v.security_state}</strong><br/>
            Source: <strong>${v.is_simulated ? 'SIMULATED' : 'HARDWARE'}</strong>
          </div>
        </div>
      `);

      marker.on('click', () => {
        if (onSelectVehicle) onSelectVehicle(v);
      });

      marker.addTo(layer);

      if (isSelected) {
        map.panTo(latLng, { animate: true });
      }
    });

    if (!hasCenteredRef.current && validCoords.length > 0 && routePoints.length === 0) {
      map.fitBounds(validCoords, { padding: [45, 45], maxZoom: 14 });
      hasCenteredRef.current = true;
    }
  }, [vehicles, selectedVehicleId, onSelectVehicle, routePoints.length]);

  // Update geofences
  useEffect(() => {
    const layer = geofenceLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    geofences
      .filter((gf) => gf.active)
      .forEach((gf) => {
        L.circle([gf.center_lat, gf.center_lng], {
          radius: gf.radius_meters,
          color: '#3b82f6',
          fillColor: '#3b82f6',
          fillOpacity: 0.08,
          weight: 1.5,
          dashArray: '6 4',
        })
          .bindTooltip(`${gf.name} (${gf.radius_meters}m)`)
          .addTo(layer);
      });
  }, [geofences]);

  // Update route polyline
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    if (routePoints.length > 0) {
      const coords = routePoints.map((p) => [p.lat, p.lng]);
      L.polyline(coords, {
        color: '#38bdf8',
        weight: 4,
        opacity: 0.85,
      }).addTo(layer);

      const start = coords[0];
      const end = coords[coords.length - 1];
      L.circleMarker(start, {
        radius: 6,
        color: '#10b981',
        fillColor: '#10b981',
        fillOpacity: 1,
      })
        .bindTooltip('Route Start')
        .addTo(layer);

      L.circleMarker(end, {
        radius: 6,
        color: '#ef4444',
        fillColor: '#ef4444',
        fillOpacity: 1,
      })
        .bindTooltip('Route End')
        .addTo(layer);

      map.fitBounds(coords, { padding: [40, 40], maxZoom: 15 });
    }
  }, [routePoints]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-xl overflow-hidden border border-slate-800/80 z-10"
    />
  );
}
