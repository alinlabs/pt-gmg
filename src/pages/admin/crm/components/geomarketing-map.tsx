import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Maximize2, MapPin } from 'lucide-react';
import type LType from 'leaflet';
import { Button } from '@/components/ui/button';
import {
  formatCoordinateString,
  type UnifiedMapPin,
} from '@/services/geomarketing-logic';
import type { CrmKategoriRecord } from '@/types/blueprint';

export interface GeoMarketingMapProps {
  pins: readonly UnifiedMapPin[];
  selectedPinId: string | null;
  onSelectPin: (id: string) => void;
  pickCoordinateMode: boolean;
  onTogglePickMode: () => void;
  draftCoords: { latitude: number; longitude: number } | null;
  onPickCoordinates: (latitude: number, longitude: number) => void;
  canWrite: boolean;
}

const PIN_COLOR: Record<
  CrmKategoriRecord,
  { fill: string; stroke: string; label: string }
> = {
  calon_pelanggan: {
    fill: '#D4A843',
    stroke: '#7C5A10',
    label: 'Calon Pelanggan',
  },
  pelanggan: {
    fill: '#16A34A',
    stroke: '#0F5132',
    label: 'Pelanggan Aktif',
  },
  mitra_strategis: {
    fill: '#0EA5E9',
    stroke: '#0369A1',
    label: 'Mitra Strategis',
  },
};

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildMarkerSvg(
  kategori: CrmKategoriRecord,
  isSelected: boolean,
): string {
  const palette = PIN_COLOR[kategori];
  const size = isSelected ? 36 : 28;
  const strokeWidth = isSelected ? 2.6 : 1.8;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2C7.86 2 4.5 5.36 4.5 9.5c0 5.33 6.32 11.42 7.05 12.1a.66.66 0 0 0 .9 0C13.18 20.92 19.5 14.83 19.5 9.5 19.5 5.36 16.14 2 12 2Z" fill="${palette.fill}" stroke="${isSelected ? '#FFFFFF' : palette.stroke}" stroke-width="${strokeWidth}" />
    <circle cx="12" cy="9.5" r="3" fill="#0F172A" />
  </svg>`;
}

function buildDraftMarkerSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="#D4A843" fill-opacity="0.22" stroke="#D4A843" stroke-width="2" stroke-dasharray="3 2" />
    <circle cx="12" cy="12" r="3.2" fill="#D4A843" stroke="#0F172A" stroke-width="1.5" />
  </svg>`;
}

function buildPopupHtml(pin: UnifiedMapPin): string {
  const palette = PIN_COLOR[pin.kategori];
  const divLabel =
    pin.divisiMinat === 'gmg_technology'
      ? 'GMG Technology'
      : 'RuangKarya by GMG';
  const nilaiLabel =
    pin.estimasiNilaiJutaRp > 0
      ? `Rp ${pin.estimasiNilaiJutaRp.toLocaleString('id-ID')} Juta`
      : 'Belum diestimasi';

  return `<div style="min-width:220px;max-width:270px;font-family:inherit;">
    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${palette.fill};margin-bottom:3px;">
      ${escapeHtml(palette.label)} · ${escapeHtml(pin.kotaProvinsi)}
    </div>
    <div style="font-size:13px;font-weight:700;line-height:1.3;margin-bottom:4px;">
      ${escapeHtml(pin.namaLokasi)}
    </div>
    <div style="font-size:11px;opacity:0.85;margin-bottom:6px;">
      ${escapeHtml(pin.alamatSingkat || pin.kotaProvinsi)}
    </div>
    <div style="border-top:1px solid rgba(148,163,184,0.28);padding-top:6px;font-size:11px;display:grid;gap:2px;">
      <div><strong>Koordinat:</strong> <span style="font-variant-numeric:tabular-nums;">${escapeHtml(formatCoordinateString(pin.latitude, pin.longitude))}</span></div>
      <div><strong>Industri:</strong> ${escapeHtml(pin.industri)} (${escapeHtml(divLabel)})</div>
      <div><strong>PIC:</strong> ${escapeHtml(pin.kontakPic || '-')}</div>
      <div><strong>Potensi:</strong> ${escapeHtml(nilaiLabel)}</div>
    </div>
  </div>`;
}

export function GeoMarketingMap({
  pins,
  selectedPinId,
  onSelectPin,
  pickCoordinateMode,
  onTogglePickMode,
  draftCoords,
  onPickCoordinates,
  canWrite,
}: GeoMarketingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const markersLayerRef = useRef<LType.LayerGroup | null>(null);
  const draftLayerRef = useRef<LType.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, LType.Marker>>(new Map());
  const hasFittedInitialRef = useRef(false);

  const onSelectPinRef = useRef(onSelectPin);
  const pickModeRef = useRef(pickCoordinateMode);
  const onPickCoordsRef = useRef(onPickCoordinates);

  onSelectPinRef.current = onSelectPin;
  pickModeRef.current = pickCoordinateMode;
  onPickCoordsRef.current = onPickCoordinates;

  const [mapReady, setMapReady] = useState(false);

  const counts = useMemo(() => {
    let calon = 0;
    let pelanggan = 0;
    let mitra = 0;
    for (const p of pins) {
      if (p.kategori === 'calon_pelanggan') calon += 1;
      else if (p.kategori === 'pelanggan') pelanggan += 1;
      else if (p.kategori === 'mitra_strategis') mitra += 1;
    }
    return { calon, pelanggan, mitra };
  }, [pins]);

  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let invalidateTimer: number | null = null;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;

      const L = await import('leaflet');
      if (cancelled || !containerRef.current) return;

      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [-6.26, 106.85],
        zoom: 10,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      const markersLayer = L.layerGroup().addTo(map);
      const draftLayer = L.layerGroup().addTo(map);

      map.on('click', (evt: LType.LeafletMouseEvent) => {
        if (!pickModeRef.current) return;
        const lat = Number(evt.latlng.lat.toFixed(6));
        const lng = Number(evt.latlng.lng.toFixed(6));
        onPickCoordsRef.current(lat, lng);
      });

      mapRef.current = map;
      markersLayerRef.current = markersLayer;
      draftLayerRef.current = draftLayer;

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          map.invalidateSize();
        });
        resizeObserver.observe(containerRef.current);
      }

      invalidateTimer = window.setTimeout(() => {
        map.invalidateSize();
      }, 160);

      setMapReady(true);
    }

    initMap();

    return () => {
      cancelled = true;
      if (invalidateTimer !== null) {
        window.clearTimeout(invalidateTimer);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (mapRef.current) {
        try {
          mapRef.current.stop();
          mapRef.current.remove();
        } catch {
          // Abaikan error pembersihan peta saat perpindahan rute cepat.
        }
        mapRef.current = null;
      }
      markersLayerRef.current = null;
      draftLayerRef.current = null;
      markerMapRef.current.clear();
      hasFittedInitialRef.current = false;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    if (!mapReady || !L || !map || !markersLayer) return;

    markersLayer.clearLayers();
    markerMapRef.current.clear();

    for (const pin of pins) {
      const isSelected = pin.id === selectedPinId;
      const iconSize = isSelected ? 36 : 28;
      const icon = L.divIcon({
        className: 'gmg-leaflet-div-icon',
        html: buildMarkerSvg(pin.kategori, isSelected),
        iconSize: [iconSize, iconSize],
        iconAnchor: [iconSize / 2, iconSize - 2],
        popupAnchor: [0, -(iconSize - 6)],
      });

      const marker = L.marker([pin.latitude, pin.longitude], {
        icon,
        title: `${pin.namaLokasi} (${formatCoordinateString(pin.latitude, pin.longitude)})`,
      });

      marker.bindPopup(buildPopupHtml(pin), {
        maxWidth: 290,
      });

      marker.on('click', () => {
        onSelectPinRef.current(pin.id);
      });

      marker.addTo(markersLayer);
      markerMapRef.current.set(pin.id, marker);
    }

    if (!hasFittedInitialRef.current && pins.length > 0) {
      const bounds = L.latLngBounds(
        pins.map((p) => [p.latitude, p.longitude] as [number, number]),
      );
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12, animate: false });
      hasFittedInitialRef.current = true;
    }
  }, [mapReady, pins, selectedPinId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !selectedPinId) return;

    const pin = pins.find((p) => p.id === selectedPinId);
    const marker = markerMapRef.current.get(selectedPinId);
    if (!pin || !marker) return;

    const targetZoom = Math.max(map.getZoom(), 11);
    map.setView([pin.latitude, pin.longitude], targetZoom, { animate: true });
    marker.openPopup();
  }, [mapReady, pins, selectedPinId]);

  useEffect(() => {
    const L = leafletRef.current;
    const draftLayer = draftLayerRef.current;
    if (!mapReady || !L || !draftLayer) return;

    draftLayer.clearLayers();
    if (draftCoords) {
      const icon = L.divIcon({
        className: 'gmg-leaflet-div-icon',
        html: buildDraftMarkerSvg(),
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      L.marker([draftCoords.latitude, draftCoords.longitude], {
        icon,
        title: `Koordinat Dipilih (${formatCoordinateString(draftCoords.latitude, draftCoords.longitude)})`,
      }).addTo(draftLayer);
    }
  }, [mapReady, draftCoords]);

  function handleFitAll() {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map || pins.length === 0) return;

    const bounds = L.latLngBounds(
      pins.map((p) => [p.latitude, p.longitude] as [number, number]),
    );
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--warna-teks-sekunder)]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#D4A843]" aria-hidden="true" />
            <span>
              Calon Pelanggan (<strong className="tabular-nums text-[var(--warna-teks-utama)]">{counts.calon}</strong>)
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
            <span>
              Pelanggan Aktif (<strong className="tabular-nums text-[var(--warna-teks-utama)]">{counts.pelanggan}</strong>)
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#0EA5E9]" aria-hidden="true" />
            <span>
              Mitra Strategis (<strong className="tabular-nums text-[var(--warna-teks-utama)]">{counts.mitra}</strong>)
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWrite && (
            <Button
              type="button"
              size="sm"
              variant={pickCoordinateMode ? 'primary' : 'outline'}
              onClick={onTogglePickMode}
              data-testid="toggle-pick-coordinate"
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {pickCoordinateMode
                  ? 'Mode Pilih Koordinat Aktif'
                  : 'Pilih Titik di Peta'}
              </span>
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleFitAll}
            disabled={pins.length === 0}
            data-testid="fit-all-pins"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Fit Semua Titik</span>
          </Button>
        </div>
      </div>

      {pickCoordinateMode && (
        <div
          role="status"
          className="rounded-md border border-[var(--warna-aksen-emas)]/40 bg-[var(--warna-aksen-emas-bg)]/15 px-3.5 py-2 text-xs text-[var(--warna-teks-utama)]"
        >
          Klik area mana saja pada peta di bawah untuk menyalin koordinat Latitude dan Longitude ke formulir titik baru.
        </div>
      )}

      <div
        className={`relative overflow-hidden rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] ${
          pickCoordinateMode ? 'cursor-crosshair' : ''
        }`}
      >
        {!mapReady && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--warna-permukaan-sekunder)] text-xs text-[var(--warna-teks-muted)]">
            Memuat peta koordinat GeoMarketing...
          </div>
        )}
        <div
          ref={containerRef}
          data-testid="geomarketing-map-canvas"
          aria-label="Peta sebaran titik koordinat GeoMarketing"
          className="h-[440px] lg:h-[520px] w-full"
        />
      </div>
    </div>
  );
}
