(function (root) {
  'use strict';
  const M = root.MHRV2 = root.MHRV2 || {};
  M.assessParcel = function (id, observationIndex = 3, investigation = null) {
    const parcel = M.getParcel(id);
    if (!parcel) throw new Error('Unknown parcel.');
    if (!Number.isInteger(observationIndex) || observationIndex < 0 || observationIndex > 3) throw new Error('Choose one of the four observation dates.');
    const asOf = M.observationDates[observationIndex];
    const observations = (parcel.observations || []).filter(item => item.date <= asOf);
    const usable = observations.filter(item => item.quality === 'usable' && ['established', 'not_established'].includes(item.plantingSignal)).sort((a, b) => a.date.localeCompare(b.date));
    const latest = usable.at(-1);
    const registry = parcel.registry || {};
    const historical = observationIndex < M.observationDates.length - 1;
    const availableAt = record => record && record.observedAt ? [record.observedAt, record.receivedAt || record.observedAt].sort().at(-1) : null;
    const visibleRecord = record => availableAt(record) && (!historical || availableAt(record) <= asOf) ? record : null;
    const contact = visibleRecord(investigation && (investigation.contact || investigation));
    const visit = visibleRecord(investigation && investigation.fieldVerification);
    // Historical selections are as-of snapshots. The latest view may include explicitly dated field follow-up after the image.
    const evidenceAsOf = [asOf, availableAt(contact), availableAt(visit)].filter(Boolean).sort().at(-1);
    const registryCurrent = registry.matched === true && Boolean(registry.verifiedAt) && registry.verifiedAt <= evidenceAsOf;
    const result = { parcelId: id, areaHa: parcel.areaHa, classification: 'inconclusive', flagged: false,
      reason: '', usableCount: usable.length, latestUsableDate: latest ? latest.date : null, asOf, evidenceAsOf,
      supportedSources: usable.map(item => item.id), canContact: registryCurrent && registry.contactAuthorized === true && Boolean(registry.recordId),
      registryStatus: registryCurrent ? 'Cultivator record matched' : 'Cultivator match not verified for this date',
      ownership: 'Not established', evidenceLevel: 'Observation sequence', window: parcel.expectedWindow || null };
    if (visit && visit.verified === true && visit.plantingStatus === 'planted') {
      result.classification = 'planted';
      result.reason = 'The ' + visit.observedAt + ' extension visit confirms planting after the last usable image. This is existing planting, not programme recovery.';
      result.supportedSources.push(visit.id);
      result.evidenceLevel = 'Extension-verified planting';
      return result;
    }
    if (contact && contact.intent === 'planned_rest' && contact.assistanceRequested === false) {
      result.classification = 'fallow';
      result.reason = 'The cultivator reports planned fallow and requests no assistance. This is not a violation; an officer reviews closure.';
      result.supportedSources.push(contact.id);
      result.evidenceLevel = 'Cultivator self-report';
      return result;
    }
    if (contact && contact.plantingStatus === 'planted' && (!latest || contact.plantingDate > latest.date)) {
      result.reason = 'The cultivator reports planting after the latest usable image. A field check is needed before treating the report as verified.';
      result.supportedSources.push(contact.id);
      result.evidenceLevel = 'Unverified newer planting report';
      return result;
    }
    if (usable.length < 2) {
      result.reason = 'Fewer than two usable observations are available. A single image cannot establish a planting delay.';
      return result;
    }
    if (latest.plantingSignal === 'established' && usable.some(item => item.date < latest.date && item.plantingSignal === 'established')) {
      result.classification = 'planted';
      result.reason = 'Repeated usable observations support crop establishment. No planting-delay case is flagged.';
      return result;
    }
    if (!parcel.expectedWindow || !parcel.expectedWindow.end) {
      result.reason = 'A locally reviewed expected planting interval is missing. No delay can be inferred.';
      return result;
    }
    if (asOf <= parcel.expectedWindow.end || latest.date <= parcel.expectedWindow.end) {
      result.reason = 'There is no usable observation after the expected planting interval. Current planting status remains inconclusive.';
      return result;
    }
    const recent = usable.slice(-2);
    if (recent.every(item => item.plantingSignal === 'not_established') && !usable.some(item => item.plantingSignal === 'established')) {
      result.classification = 'possible_delay';
      result.flagged = true;
      result.reason = contact && contact.intent === 'wants_to_plant'
        ? 'The sequence suggests a delay. The cultivator reports a machinery barrier, but its cause and any viable response still require extension verification.'
        : 'Repeated usable observations show no establishment signal after the expected interval. Investigate the reason before recommending action.';
      if (contact && contact.id) result.supportedSources.push(contact.id);
    } else {
      result.reason = 'The observation sequence is mixed or incomplete. Request clarification rather than flagging a confirmed delay.';
    }
    return result;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(globalThis);
