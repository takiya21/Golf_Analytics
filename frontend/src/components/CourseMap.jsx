import React, { useCallback, useMemo, useRef, useState } from 'react';
import { GoogleMap, Marker, Circle, OverlayView, Polyline } from '@react-google-maps/api';
import { HOLE_COORDINATES } from '../data/courseCoordinates';
import { loadLayups, saveLayup } from '../storage/layups';
import { calcBearing, calcDistanceMeters, offsetPosition, shotDistanceYards, zoomToFit } from '../utils/geo';

const MAP_CONTAINER_STYLE = {
  width: '100%',
  height: '100%',
};

const MAP_OPTIONS = {
  mapTypeId: 'satellite',
  disableDefaultUI: true,
  zoomControl: true,
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: true,
  gestureHandling: 'greedy',
  // 航空写真を好きな向きに回せるのは VECTOR 表示だけ（RASTER では heading が効かない）
  renderingType: 'VECTOR',
  isFractionalZoomEnabled: true, // 整数に丸めると長いホールの端が切れる
  tiltInteractionEnabled: false,
  tilt: 0,
  minZoom: 5,
};

// 上に別の表示を重ねる画面用。拡大・縮小は指で行う
const MAP_OPTIONS_BARE = { ...MAP_OPTIONS, zoomControl: false, fullscreenControl: false };

// マーカーアイコン定義
const CURRENT_POS_ICON = {
  path: 0, // google.maps.SymbolPath.CIRCLE
  scale: 10,
  fillColor: '#4285F4',
  fillOpacity: 1,
  strokeColor: '#ffffff',
  strokeWeight: 3,
};

const TEE_ICON = {
  path: 0,
  scale: 8,
  fillColor: '#FF6B6B',
  fillOpacity: 0.9,
  strokeColor: '#ffffff',
  strokeWeight: 2,
};

// ティーショットの目安の地点。指でつかめるよう、点の周りの透明な部分（直径 48px）も反応させる
const LAYUP_SIZE = 48;
const LAYUP_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${LAYUP_SIZE}" height="${LAYUP_SIZE}"><circle cx="24" cy="24" r="7" fill="#ffd54a" stroke="#17211b" stroke-width="2"/></svg>`;
const LAYUP_ICON = {
  url: `data:image/svg+xml,${encodeURIComponent(LAYUP_SVG)}`,
  anchor: { x: LAYUP_SIZE / 2, y: LAYUP_SIZE / 2 },
};
const LAYUP_SHAPE = { type: 'circle', coords: [LAYUP_SIZE / 2, LAYUP_SIZE / 2, LAYUP_SIZE / 2] };
const LAYUP_OPTIONS = { crossOnDrag: false, raiseOnDrag: false };
const toPosition = (e) => ({ lat: e.latLng.lat(), lng: e.latLng.lng() });

/** 地図上の目安と同じ黄色い点。消している間は、灰色にして斜線を引く */
const LayupIcon = ({ hidden }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="6" fill={hidden ? '#9aa39d' : '#ffd54a'} />
    {hidden && <path d="M4 4 20 20" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />}
  </svg>
);

const RestoreIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 5 4 9l4 4M4 9h9a5 5 0 0 1 0 10H9" />
    <circle cx="19" cy="6" r="3" fill="#ffd54a" stroke="none" />
  </svg>
);

const NO_COLORS = {};

// 地図の端から、ティー・グリーンまでの余白（px）。left と right は、重ねた表示を避けて左右にずらす量
const DEFAULT_PADDING = { top: 50, bottom: 50, left: 0, right: 0 };

/** ティーを下、グリーンを上にして、ホール全体が縦に収まるように表示する */
const showWholeHole = (map, { tee, layup, green }, padding) => {
  if (map.getRenderingType?.() === 'RASTER') {
    // 地図を回せない端末では、北が上のまま全体を収める
    const bounds = new window.google.maps.LatLngBounds();
    bounds.extend(tee);
    bounds.extend(green);
    if (layup) bounds.extend(layup);
    map.fitBounds(bounds, 40);
    return;
  }
  const heading = calcBearing(tee.lat, tee.lng, green.lat, green.lng);
  const meters = calcDistanceMeters(tee.lat, tee.lng, green.lat, green.lng);
  const pixels = Math.max(map.getDiv().clientHeight - padding.top - padding.bottom, 100);
  const metersPerPixel = meters / pixels;
  const middle = { lat: (tee.lat + green.lat) / 2, lng: (tee.lng + green.lng) / 2 };
  map.moveCamera({
    center: offsetPosition(
      middle,
      heading,
      ((padding.top - padding.bottom) / 2) * metersPerPixel,
      ((padding.right - padding.left) / 2) * metersPerPixel
    ),
    heading,
    tilt: 0,
    zoom: zoomToFit(meters, middle.lat, pixels),
  });
};

/**
 * ホールの航空写真に、ショットの印・線・飛距離と現在地を重ねて表示する。
 * Google Maps の読み込みが終わってから使うこと。children は地図の上に重ねる。
 */
const CourseMap = ({ holeNumber, yardage, shots, currentPos, dateColorMap = NO_COLORS, onClick, padding = DEFAULT_PADDING, showControls = true, children }) => {
  const mapRef = useRef(null);
  const mapInitializedRef = useRef(false);
  const holeCoords = HOLE_COORDINATES[holeNumber];
  // 目安を消したホール。別のホールへ移ると、また表示する
  const [layupHiddenHole, setLayupHiddenHole] = useState(null);
  const showLayup = layupHiddenHole !== holeNumber;
  const [movedLayups, setMovedLayups] = useState(loadLayups);
  const [draggingLayup, setDraggingLayup] = useState(null); // 動かしている途中の位置

  // マップの中心をティーとグリーンの中間に設定（useMemo で参照を安定化）
  const mapCenter = useMemo(() => holeCoords
    ? {
        lat: (holeCoords.tee.lat + holeCoords.green.lat) / 2,
        lng: (holeCoords.tee.lng + holeCoords.green.lng) / 2,
      }
    : { lat: 34.804, lng: 137.564 }, [holeCoords]);

  const onMapLoad = useCallback((map) => {
    mapRef.current = map;
    mapInitializedRef.current = true;
    if (!holeCoords) return;
    showWholeHole(map, holeCoords, padding);
    // 回転できるかどうかは読み込み後に決まるので、決まったら合わせ直す
    window.google.maps.event.addListenerOnce(map, 'renderingtype_changed', () => showWholeHole(map, holeCoords, padding));
  }, [holeCoords, padding]);

  // マップを初期状態（ホール全体表示・向き）に戻す
  const handleResetMap = useCallback(() => {
    if (mapRef.current && holeCoords) showWholeHole(mapRef.current, holeCoords, padding);
  }, [holeCoords, padding]);

  // 番号付きマーカーアイコンを生成
  const getShotMarkerIcon = useCallback((shotNumber, shotType, dateColor) => {
    let fillColor = dateColor || '#ffffff';
    if (shotType === 'ob') fillColor = '#e74c3c';
    else if (shotType === 'penalty') fillColor = '#f39c12';
    return {
      path: 0, // google.maps.SymbolPath.CIRCLE
      scale: 14,
      fillColor,
      fillOpacity: 0.9,
      strokeColor: fillColor === '#ffffff' ? '#17211b' : '#ffffff',
      strokeWeight: 2,
      labelOrigin: typeof google !== 'undefined'
        ? new google.maps.Point(0, 0)
        : undefined,
    };
  }, []);

  // ショット間の飛距離を計算してポリラインデータを生成（日付ごとにグループ化）
  const shotPolylines = useMemo(() => {
    if (!shots || shots.length < 2) return [];
    const lines = [];
    // 日付ごとにショットをグループ化して各日付内でポリラインを生成
    const byDate = {};
    shots.forEach((s) => {
      const d = s._date || '_';
      if (!byDate[d]) byDate[d] = [];
      byDate[d].push(s);
    });
    Object.entries(byDate).forEach(([date, dateShots]) => {
      for (let i = 0; i < dateShots.length - 1; i++) {
        const from = dateShots[i];
        const to = dateShots[i + 1];
        const distYd = shotDistanceYards(from, to);
        if (distYd === null) continue; // 位置が欠けたショットは線を引けない
        lines.push({
          path: [from.pos, to.pos],
          distance: distYd,
          midpoint: {
            lat: (from.pos.lat + to.pos.lat) / 2,
            lng: (from.pos.lng + to.pos.lng) / 2,
          },
          shotType: from.shotType,
          dateColor: dateColorMap[date] || '#ffffff',
        });
      }
    });
    return lines;
  }, [shots, dateColorMap]);

  // マップのズームレベルを計算
  const getZoomLevel = () => {
    if (!holeCoords) return 17;
    // ヤーデージに基づいてズームを調整
    if (yardage > 450) return 16;
    if (yardage > 350) return 17;
    if (yardage > 200) return 17;
    return 18;
  };

  // ティーからグリーンへのフェアウェイライン。中間地点の目安を出している間は、そこを通る
  const isLayupMoved = Boolean(holeCoords?.layup && movedLayups[holeNumber]);
  const savedLayup = isLayupMoved ? movedLayups[holeNumber] : holeCoords?.layup;
  const layup = draggingLayup || savedLayup;
  const fairwayPath = useMemo(
    () => (holeCoords ? [holeCoords.tee, showLayup && layup, holeCoords.green].filter(Boolean) : []),
    [holeCoords, showLayup, layup]
  );

  return (
    <div className="gps-map-container">
      <GoogleMap
        mapContainerStyle={MAP_CONTAINER_STYLE}
        center={mapInitializedRef.current ? undefined : mapCenter}
        zoom={mapInitializedRef.current ? undefined : getZoomLevel()}
        options={showControls ? MAP_OPTIONS : MAP_OPTIONS_BARE}
        onLoad={onMapLoad}
        onClick={onClick}
      >
        {/* ティーからグリーンまでの点線 */}
        {fairwayPath.length > 0 && (
          <Polyline
            path={fairwayPath}
            options={{
              strokeOpacity: 0,
              geodesic: true,
              icons: [{
                icon: { path: 'M 0,0 0,0.1', strokeColor: '#ffffff', strokeOpacity: 0.95, strokeWeight: 3, scale: 1 },
                offset: '0',
                repeat: '10px',
              }],
            }}
          />
        )}

        {/* ティーマーカー */}
        {holeCoords && (
          <Marker
            position={holeCoords.tee}
            icon={TEE_ICON}
            title={`Hole ${holeNumber} Tee`}
          />
        )}

        {/* 中間地点の目安。指で動かせる。動かさずに押したときは、地図を押したのと同じにする */}
        {layup && showLayup && (
          <>
            <Marker
              position={savedLayup}
              icon={LAYUP_ICON}
              shape={LAYUP_SHAPE}
              options={LAYUP_OPTIONS}
              title="中間地点の目安（動かせます）"
              draggable
              onClick={onClick}
              onDrag={(e) => setDraggingLayup(toPosition(e))}
              onDragEnd={(e) => {
                setMovedLayups(saveLayup(holeNumber, toPosition(e)));
                setDraggingLayup(null);
              }}
            />
            <OverlayView position={layup} mapPaneName={OverlayView.OVERLAY_LAYER}>
              <div className="layup-label">
                <strong>{shotDistanceYards({ pos: holeCoords.tee }, { pos: layup })} yd</strong>
                <span>残り {shotDistanceYards({ pos: layup }, { pos: holeCoords.green })} yd</span>
              </div>
            </OverlayView>
          </>
        )}

        {/* ── ショットログ：ポリライン（ショット間の線） ── */}
        {shotPolylines.map((line, idx) => (
          <React.Fragment key={`shot-line-${idx}`}>
            <Polyline
              path={line.path}
              options={{
                strokeColor: line.shotType === 'ob' ? '#e74c3c' : line.shotType === 'penalty' ? '#f39c12' : line.dateColor,
                strokeOpacity: 0.9,
                strokeWeight: 3,
                geodesic: true,
              }}
            />
            {/* 距離ラベル */}
            <OverlayView
              position={line.midpoint}
              mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
            >
              <div className="shotlog-distance-label">
                {line.distance} yd
              </div>
            </OverlayView>
          </React.Fragment>
        ))}

        {/* ── ショットログ：番号付きマーカー ── */}
        {shots && shots.map((shot, idx) => shot.pos && (
          <Marker
            key={`shot-marker-${idx}`}
            position={shot.pos}
            icon={getShotMarkerIcon(shot.number, shot.shotType, dateColorMap[shot._date])}
            label={{
              text: String(shot.number),
              color: dateColorMap[shot._date] || shot.shotType === 'ob' || shot.shotType === 'penalty' ? '#ffffff' : '#17211b',
              fontWeight: 'bold',
              fontSize: '12px',
            }}
            title={`#${shot.number} ${shot.club || 'クラブ未入力'} (${shot.lie || ''})`}
            zIndex={100 + idx}
          />
        ))}

        {/* 現在地マーカー */}
        {currentPos && (
          <>
            <Circle
              center={currentPos}
              radius={8}
              options={{
                fillColor: '#4285F4',
                fillOpacity: 0.15,
                strokeColor: '#4285F4',
                strokeWeight: 1,
              }}
            />
            <Marker
              position={currentPos}
              icon={CURRENT_POS_ICON}
              title="現在地"
              zIndex={999}
            />
          </>
        )}

      </GoogleMap>

      {/* マップ初期状態リセットボタン */}
      <button
        className="gps-reset-btn"
        onClick={handleResetMap}
        title="マップを初期表示に戻す"
        aria-label="地図を最初の表示に戻す"
      >
        ↺
      </button>

      {layup && (
        <button
          type="button"
          className="layup-toggle-btn"
          title={showLayup ? '中間地点の目安を消す' : '中間地点の目安を出す'}
          aria-label={showLayup ? '中間地点の目安を消す' : '中間地点の目安を出す'}
          onClick={() => setLayupHiddenHole(showLayup ? holeNumber : null)}
        >
          <LayupIcon hidden={!showLayup} />
        </button>
      )}
      {isLayupMoved && showLayup && (
        <button
          type="button"
          className="layup-toggle-btn layup-restore-btn"
          title="目安を最初の位置に戻す"
          aria-label="目安を最初の位置に戻す"
          onClick={() => setMovedLayups(saveLayup(holeNumber, null))}
        >
          <RestoreIcon />
        </button>
      )}

      {children}
    </div>
  );
};

export default CourseMap;
