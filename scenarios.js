(function (root) {
  'use strict';
  const M = root.MHRV2 = root.MHRV2 || {};
  M.observationDates = ['2027-04-20', '2027-04-28', '2027-05-04', '2027-05-10'];
  M.scenarioDate = '2027-05-10';
  M.expectedWindow = { start: '2027-04-20', end: '2027-05-04', source: 'CALENDAR-01', authority: 'Illustrative local agronomist',
    note: 'Expected planting interval for this rice cluster. This is a comparison baseline, not proof that late planting remains viable.' };
  function observation(parcelId, index, quality, plantingSignal) {
    return { id: parcelId + '-OBS-' + (index + 1), date: M.observationDates[index], sensor: index % 2 ? 'Sentinel-2 optical example' : 'Sentinel-1 radar example',
      quality, plantingSignal, notes: quality !== 'usable' ? 'Observation cannot establish planting status.'
        : plantingSignal === 'established' ? 'The temporal product supports crop establishment by this observation date.'
          : 'No establishment signal in this dated observation; interpretation requires the sequence and planting baseline.',
      derivedProduct: 'Authored temporal crop-observation product', modelVersion: 'example-sequence-v2',
      sample: true, attribution: 'Illustrative record; not an actual satellite acquisition or PRiSM parcel product' };
  }
  function parcel(id, areaHa, name, signals, qualities, matched) {
    return { id, name, areaHa, crop: 'Rice', location: 'Illustrative Iloilo cluster', expectedWindow: { ...M.expectedWindow },
      dataStatus: 'Authored parcel record', boundaryVersion: 'illustrative-v2',
      registry: { boundaryId: 'BOUNDARY-' + id, gpxId: 'GPX-DEMO-' + id, source: 'Illustrative FFRS-linked cultivator register', matched,
        recordId: matched ? 'FFRS-DEMO-' + id : null, cultivator: matched ? name + ' cultivator representative' : 'No confirmed cultivator match',
        tenure: matched ? 'Cultivator role recorded; tenure not verified' : 'Unknown', verifiedAt: matched ? '2027-05-09' : null,
        contactAuthorized: matched, ownership: 'Not established' },
      observations: signals.map((signal, index) => observation(id, index, qualities[index], signal)) };
  }
  M.parcels = [
    parcel('P1', 12, 'North fields', ['not_established', 'established', 'established', 'established'], ['usable', 'usable', 'usable', 'usable'], true),
    parcel('P2', 8, 'Canal-side fields', ['not_established', 'not_established', 'established', 'established'], ['usable', 'usable', 'usable', 'usable'], true),
    parcel('P3', 10, 'East fields', ['not_established', 'not_established', 'not_established', 'not_established'], ['usable', 'usable', 'usable', 'usable'], true),
    parcel('P4', 10, 'South fields', ['not_established', 'not_established', 'not_established', 'not_established'], ['usable', 'usable', 'usable', 'usable'], true),
    parcel('P5', 8, 'Western boundary', ['not_established', 'unknown', 'unknown', 'unknown'], ['usable', 'cloud_obscured', 'ambiguous', 'cloud_obscured'], false),
    parcel('P6', 12, 'Upper paddy', ['not_established', 'not_established', 'not_established', 'unknown'], ['usable', 'usable', 'usable', 'cloud_obscured'], true)
  ];
  const delayReport = { id: 'CONTACT-P3', type: 'farmer_report', observedAt: '2027-05-10', receivedAt: '2027-05-10',
    respondent: 'Registered cultivator representative', contactAuthorized: true, consent: true, status: 'self_reported',
    plantingStatus: 'not_planted', intent: 'wants_to_plant', reason: 'Could not secure land-preparation machinery', causeVerified: false,
    quote: 'We want to plant, but we could not secure land-preparation machinery. Please ask the extension officer what can still be done.',
    assistanceRequested: true, sample: true };
  const fallowReport = { id: 'CONTACT-P4', type: 'farmer_report', observedAt: '2027-05-10', receivedAt: '2027-05-10',
    respondent: 'Registered cultivator representative', contactAuthorized: true, consent: true, status: 'self_reported',
    plantingStatus: 'fallow', intent: 'planned_rest', reason: 'Planned fallow for this season', causeVerified: false,
    quote: 'We planned to rest this field this season. We are not requesting planting assistance.', assistanceRequested: false, sample: true };
  const recentReport = { id: 'CONTACT-P6', type: 'farmer_report', observedAt: '2027-05-10', receivedAt: '2027-05-10',
    respondent: 'Registered cultivator representative', contactAuthorized: true, consent: true, status: 'self_reported',
    plantingStatus: 'planted', plantingDate: '2027-05-07', intent: 'already_planted', reason: 'Planting occurred after the latest usable image', causeVerified: false,
    quote: 'We planted on 7 May. Your last usable image is from 4 May.', assistanceRequested: false, sample: true };
  M.scenarios = [
    { id: 'delay', caseId: 'MHR-REVIEW-01', parcelId: 'P3', title: 'A delay to investigate', subtitle: 'Reported planting barrier',
      description: 'Repeated observations suggest delayed planting. Ask the cultivator, then request verification of the reported barrier.',
      owner: 'Municipal agriculture officer', investigation: delayReport },
    { id: 'fallow', caseId: 'MHR-REVIEW-02', parcelId: 'P4', title: 'A deliberate choice to rest', subtitle: 'Planned fallow',
      description: 'The same surface signal can reflect an intentional decision. Record the explanation and let the officer review closure.',
      owner: 'Municipal agriculture officer', investigation: fallowReport },
    { id: 'recent', caseId: 'MHR-REVIEW-03', parcelId: 'P6', title: 'Planting newer than the image', subtitle: 'Recent planting report',
      description: 'An older usable image cannot establish current conditions. Reconcile the farmer report with a field visit.',
      owner: 'Municipal agriculture officer', investigation: recentReport,
      fieldVerification: { id: 'VISIT-P6', type: 'extension_visit', observedAt: '2027-05-11', receivedAt: '2027-05-11',
        officer: 'Illustrative extension officer', plantingStatus: 'planted', plantingDate: '2027-05-07', verified: true,
        note: 'The visit confirms crop establishment and the reported 7 May planting date. Planting preceded any programme support.', sample: true } }
  ];
  M.getParcel = id => M.parcels.find(item => item.id === id);
  M.getScenario = id => M.scenarios.find(item => item.id === id);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(globalThis);
