import React, { useCallback, useMemo, useRef } from 'react';
import { GoogleMap, Marker, Circle, OverlayView, Polyline } from '@react-google-maps/api';
import { HOLE_COORDINATES } from '../data/courseCoordinates';
import { calcBearing, shotDistanceYards } from '../utils/geo';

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
  rotateControl: true,
  tilt: 45,
  minZoom: 5,
};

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

const NO_COLORS = {};

/**
 * ホールの航空写真に、ショットの印・線・飛距離と現在地を重ねて表示する。
 * Google Maps の読み込みが終わってから使うこと。children は地図の上に重ねる。
 */
const CourseMap = ({ holeNumber, yardage, shots, currentPos, dateColorMap = NO_COLORS, onClick, children }) => {
  const mapRef = useRef(null);
  const mapInitializedRef = useRef(false);
  const holeCoords = HOLE_COORDINATES[holeNumber];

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
    if (holeCoords) {
      // ティー → グリーン方位を計算してグリーンが画面上部に来るよう heading を適用
      const bearing = calcBearing(
        holeCoords.tee.lat, holeCoords.tee.lng,
        holeCoords.green.lat, holeCoords.green.lng
      );
      map.setHeading(bearing);
      // ティー〜グリーンがちょうど映るように fitBounds
      const bounds = new window.google.maps.LatLngBounds();
      bounds.extend(holeCoords.tee);
      bounds.extend(holeCoords.green);
      map.fitBounds(bounds, { top: 60, bottom: 60, left: 40, right: 40 });
    }
  }, [holeCoords]);

  // マップを初期状態（ホール全体表示・向き・傾き）に戻す
  const handleResetMap = useCallback(() => {
    if (!mapRef.current || !holeCoords) return;
    const map = mapRef.current;
    const bearing = calcBearing(
      holeCoords.tee.lat, holeCoords.tee.lng,
      holeCoords.green.lat, holeCoords.green.lng
    );
    map.setHeading(bearing);
    map.setTilt(45);
    // ティー〜グリーンがちょうど映るように fitBounds
    const bounds = new window.google.maps.LatLngBounds();
    bounds.extend(holeCoords.tee);
    bounds.extend(holeCoords.green);
    map.fitBounds(bounds, { top: 60, bottom: 60, left: 40, right: 40 });
  }, [holeCoords]);

  // 番号付きマーカーアイコンを生成
  const getShotMarkerIcon = useCallback((shotNumber, shotType, dateColor) => {
    let fillColor = dateColor || '#667eea';
    if (shotType === 'ob') fillColor = '#e74c3c';
    else if (shotType === 'penalty') fillColor = '#f39c12';
    return {
      path: 0, // google.maps.SymbolPath.CIRCLE
      scale: 14,
      fillColor,
      fillOpacity: 0.9,
      strokeColor: '#ffffff',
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
          dateColor: dateColorMap[date] || '#00bcd4',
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

  // ティーからグリーンへのフェアウェイライン
  const fairwayPath = holeCoords
    ? [holeCoords.tee, holeCoords.green]
    : [];

  return (
    <div className="gps-map-container">
      <GoogleMap
        mapContainerStyle={MAP_CONTAINER_STYLE}
        center={mapInitializedRef.current ? undefined : mapCenter}
        zoom={mapInitializedRef.current ? undefined : getZoomLevel()}
        options={MAP_OPTIONS}
        onLoad={onMapLoad}
        onClick={onClick}
      >
        {/* フェアウェイライン（ティー→グリーン） */}
        {fairwayPath.length === 2 && (
          <Polyline
            path={fairwayPath}
            options={{
              strokeColor: '#FFD700',
              strokeOpacity: 0.6,
              strokeWeight: 3,
              geodesic: true,
              icons: [{
                icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3 },
                offset: '0',
                repeat: '20px',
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
              color: '#ffffff',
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

        {/* ティー→グリーン距離ライン */}
        {holeCoords && (
          <Polyline
            path={[holeCoords.tee, holeCoords.green]}
            options={{
              strokeColor: '#4285F4',
              strokeOpacity: 0.8,
              strokeWeight: 2,
              geodesic: true,
            }}
          />
        )}
      </GoogleMap>

      {/* マップ初期状態リセットボタン */}
      <button
        className="gps-reset-btn"
        onClick={handleResetMap}
        title="マップを初期表示に戻す"
      >
        🔄
      </button>

      {children}
    </div>
  );
};

export default CourseMap;
