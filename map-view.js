(function (root) {
  'use strict';
  const MHRV2 = root.MHRV2 = root.MHRV2 || {};
  let sequence = 0;
  // Hand-traced against the generated illustration, not surveyed geography.
  // Hectares are authored case inputs, not measurements from image pixels.
  const parcels = [
    { id: 'P1', areaHa: 12, points: '286,96 423,57 577,42 639,122 686,207 554,240 286,291 276,205', labelX: 470, labelY: 166 },
    { id: 'P2', areaHa: 8, points: '688,366 753,316 1078,228 1098,248 1094,483 1004,496 715,516 693,496', labelX: 897, labelY: 385 },
    { id: 'P3', areaHa: 10, points: '1011,53 1108,24 1219,17 1248,45 1339,44 1366,123 1357,196 1111,210 1077,116', labelX: 1208, labelY: 124 },
    { id: 'P4', areaHa: 10, points: '1018,505 1102,494 1318,502 1270,570 1231,641 1204,711 1055,726 1034,665', labelX: 1145, labelY: 600 },
    { id: 'P5', areaHa: 8, points: '342,582 687,534 712,584 732,720 639,743 489,761 467,727 400,706 351,712', labelX: 533, labelY: 646 },
    { id: 'P6', areaHa: 12, points: '686,158 796,103 991,57 1085,218 991,249 760,298 746,299 720,244', labelX: 883, labelY: 181 }
  ];
  const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const labels = { planted: 'Planting observed', possible_delay: 'Possible planting delay', inconclusive: 'Observation inconclusive', fallow: 'Planned fallow reported' };

  function parcelShape(id) {
    const parcel = parcels.find(item => item.id === id);
    if (!parcel) return null;
    const vertices = parcel.points.split(' ').map(pair => pair.split(',').map(Number));
    const minX = Math.min(...vertices.map(point => point[0]));
    const maxX = Math.max(...vertices.map(point => point[0]));
    const minY = Math.min(...vertices.map(point => point[1]));
    const maxY = Math.max(...vertices.map(point => point[1]));
    return { ...parcel, viewBox: [minX - 20, minY - 20, maxX - minX + 40, maxY - minY + 40].join(' ') };
  }

  function renderMap({ selectedParcel = 'P3', observationIndex = 3, layer = 'assessment', assessments = {}, compare = false } = {}) {
    const key = 'harvest-landcover-' + (++sequence);
    const boundariesOnly = layer === 'boundaries';
    const split = compare && !boundariesOnly;
    const fieldMarkup = parcels.map(parcel => {
      const assessment = assessments[parcel.id] || {};
      const classification = Object.hasOwn(labels, assessment.classification) ? assessment.classification : 'inconclusive';
      const flagged = !boundariesOnly && assessment.flagged === true && classification === 'possible_delay' && ['P3', 'P4'].includes(parcel.id);
      const tone = boundariesOnly ? 'boundary' : flagged ? 'flagged' : classification === 'possible_delay' ? 'unflagged' : classification;
      const selected = selectedParcel === parcel.id;
      const stateLabel = boundariesOnly ? 'Field boundary' : labels[classification];
      const flagMarker = flagged ? `<g class="field-flag" aria-hidden="true" ${split ? `clip-path="url(#${key}-assessment)"` : ''}><circle cx="${parcel.labelX + 35}" cy="${parcel.labelY - 22}" r="14" fill="#ffc45e" stroke="#503816" stroke-width="1.5"/><text x="${parcel.labelX + 35}" y="${parcel.labelY - 17}" text-anchor="middle" fill="#362711" font-weight="800" font-size="20">!</text></g>` : '';
      const classificationShape = `<polygon class="landcover-shape landcover-${tone}" points="${parcel.points}" ${tone === 'inconclusive' ? `fill="url(#${key}-unknown)"` : ''} ${split ? `clip-path="url(#${key}-assessment)"` : ''}/>`;
      return `<g class="field-parcel${selected ? ' is-selected' : ''}" data-parcel="${parcel.id}" data-classification="${boundariesOnly ? 'boundary' : classification}" data-flagged="${flagged}" tabindex="0" role="button" aria-pressed="${selected}" aria-label="${escape(parcel.id + ', ' + parcel.areaHa + ' hectares. ' + stateLabel + (flagged ? '. Flagged for investigation.' : '.'))}">
        <polygon class="field-boundary" points="${parcel.points}"/>
        <polygon class="field-selection" points="${parcel.points}"/>
        ${classificationShape}
        <g class="field-label" transform="translate(${parcel.labelX} ${parcel.labelY})" aria-hidden="true"><rect x="-29" y="-21" width="58" height="37" rx="7"/><text text-anchor="middle" y="5">${parcel.id}</text></g>
        ${flagMarker}
      </g>`;
    }).join('');
    const legend = boundariesOnly
      ? '<span><i class="legend-boundary"></i>Field boundaries</span>'
      : '<span><i class="legend-planted"></i>Planting observed</span><span><i class="legend-flagged"></i>Possible delay</span><span><i class="legend-inconclusive"></i>Inconclusive</span><span><i class="legend-fallow"></i>Planned fallow reported</span>';
    return `<figure class="parcel-map landcover-map" data-observation-index="${Number(observationIndex)}" data-layer="${boundariesOnly ? 'boundaries' : 'assessment'}">
      <svg class="landcover-canvas" viewBox="0 0 1672 941" role="group" aria-labelledby="${key}-title ${key}-description" xmlns="http://www.w3.org/2000/svg">
        <title id="${key}-title">Six illustrative rice parcels, 60 hectares in the authored case</title>
        <desc id="${key}-description">AI-generated field backdrop, not satellite evidence. Boundaries follow the illustration; their areas and dated assessments are authored. Select a parcel to inspect its records.</desc>
        <defs>
          <pattern id="${key}-unknown" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="17" height="17" fill="#65b9df" fill-opacity=".07"/><path d="M0 0V17" stroke="#9ad4ee" stroke-opacity=".65" stroke-width="3"/></pattern>
          ${split ? `<clipPath id="${key}-assessment"><rect x="836" y="0" width="836" height="941"/></clipPath>` : ''}
        </defs>
        <style>
          .landcover-map{margin:0;min-width:0}.landcover-map .landcover-canvas{display:block;width:100%;height:100%;font-family:'DM Sans',sans-serif;background:#294322}
          .landcover-map .field-boundary,.landcover-map .field-selection,.landcover-map .landcover-shape{vector-effect:non-scaling-stroke;stroke-linejoin:round}
          .landcover-map .field-boundary{fill:none;stroke:#fff;stroke-opacity:.85;stroke-width:1.2}
          .landcover-map .field-selection{fill:none;stroke:#fff;stroke-width:5;opacity:0}
          .landcover-map .field-parcel{cursor:pointer;outline:none}.landcover-map .field-parcel.is-selected .field-selection,.landcover-map .field-parcel:focus-visible .field-selection{opacity:1}
          .landcover-map .landcover-shape{stroke-width:2;transition:fill .2s,stroke .2s}
          .landcover-map .landcover-planted{fill:#5fa86d;fill-opacity:.07;stroke:#a4dfaa}
          .landcover-map .landcover-flagged{fill:#f2b145;fill-opacity:.15;stroke:#ffc45e;stroke-width:2.5}
          .landcover-map .landcover-inconclusive{stroke:#9ed9f1;stroke-width:2;stroke-dasharray:6 5}
          .landcover-map .landcover-fallow,.landcover-map .landcover-unflagged{fill:#dedfd1;fill-opacity:.06;stroke:#d8ded1}
          .landcover-map .landcover-boundary{fill:transparent;stroke:#fff;stroke-width:1.4}
          .landcover-map .field-parcel:hover .field-selection{opacity:.7}.landcover-map .field-parcel:focus-visible .field-selection{stroke-dasharray:5 3}
          .landcover-map .field-label{pointer-events:none}.landcover-map .field-label rect{fill:#fff;stroke:#24472e;stroke-opacity:.28;stroke-width:1}.landcover-map .field-label text{fill:#213b2b;font-size:23px;font-weight:700}
          .landcover-map .field-flag{pointer-events:none}.landcover-map .map-comparison-label{fill:#fff;font-size:21px;font-weight:600;paint-order:stroke;stroke:#153323;stroke-width:4px}
          .landcover-map .landcover-legend{display:flex;flex-wrap:wrap;gap:8px 17px;font-size:11px;line-height:1.5;color:#435445;padding:12px 14px 4px;background:#fff}
          .landcover-map .landcover-legend>span{display:inline-flex;align-items:center;gap:7px}.landcover-map .landcover-legend i{width:11px;height:11px;border-radius:3px;display:inline-block;box-sizing:border-box}
          .landcover-map .legend-planted{background:#e2f1df;border:2px solid #4e8556}.landcover-map .legend-flagged{background:#ffdfa5;border:2px solid #ac7422}.landcover-map .legend-inconclusive{background:repeating-linear-gradient(45deg,#d3eaf4 0 2px,#fff 2px 4px);border:1px dashed #427b99}.landcover-map .legend-fallow{background:#e1e4dc;border:1px solid #82917a}.landcover-map .legend-boundary{background:#fff;border:1px solid #63765d}
          .landcover-map .landcover-caption{margin:0;padding:5px 14px 12px;background:#fff;font-size:11px;line-height:1.5;color:#566052}
          @media(prefers-reduced-motion:reduce){.landcover-map .landcover-shape{transition:none}}
        </style>
        <image href="assets/rice-fields.png" x="0" y="0" width="1672" height="941" preserveAspectRatio="xMidYMid meet"/>
        ${fieldMarkup}
        ${split ? '<path d="M836 0V941" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"/><text class="map-comparison-label" x="36" y="43">Field boundaries</text><text class="map-comparison-label" x="872" y="43">Authored assessment</text>' : ''}
      </svg>
      <div class="landcover-legend" aria-label="Map legend">${legend}</div>
      <figcaption class="landcover-caption">Illustrative field backdrop · dated layers are authored observations.${split ? ' The same illustration is shown on both sides.' : ''}</figcaption>
    </figure>`;
  }

  Object.assign(MHRV2, { renderMap, parcelShape });
  if (typeof module !== 'undefined' && module.exports) module.exports = { renderMap, parcelShape };
})(globalThis);
