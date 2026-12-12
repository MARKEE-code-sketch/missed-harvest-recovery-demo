(function (root) {
  'use strict';
  const M = root.MHRV2 = root.MHRV2 || {};
  const copy = value => JSON.parse(JSON.stringify(value));
  function createBrief(state, scenario) {
    const parcel = M.getParcel(state.parcelId);
    const registry = parcel.registry || {};
    const contact = state.investigation.contact;
    const imageAssessment = M.assessParcel(state.parcelId, state.observationIndex);
    const base = { title: 'Investigation brief', summary: '',
      observations: [imageAssessment.reason], reported: [contact.quote], verified: [], unknowns: [],
      recommendation: '', nextAction: '', owner: scenario.owner,
      proposedTask: { id: scenario.caseId + '-REVIEW', title: '', checks: [], status: 'proposed', assignedTo: null },
      decision: null, sourceIds: [...state.assessment.supportedSources, registry.boundaryId, registry.gpxId, registry.recordId].filter(Boolean),
      harvestTonnes: null, roi: null, ownership: 'Not established' };
    if (scenario.id === 'delay') {
      base.title = 'Reported planting barrier: verification needed';
      base.summary = 'A possible delay is supported by the observation sequence. The machinery barrier is a cultivator self-report, not a verified cause.';
      base.unknowns = ['Whether the reported barrier is current and complete', 'Whether planting is still agronomically viable', 'Water and field readiness', 'Actual provider availability and any support cost'];
      base.recommendation = 'Assign an extension review to establish the barrier and viable next steps. Do not allocate equipment or claim additional production.';
      base.nextAction = 'Officer decides whether to assign the proposed extension review.';
      base.proposedTask.title = 'Verify reported barrier and planting viability';
      base.proposedTask.checks = ['Confirm field condition and the reported machinery barrier', 'Obtain current agronomic advice and water/access evidence', 'Check provider availability only if a viable intervention is established', 'Return options and evidence for a later officer decision'];
      base.decision = 'assign_review';
    } else if (scenario.id === 'fallow') {
      base.title = 'Planned fallow: closure recommended';
      base.summary = 'The cultivator reports a deliberate rest period and requests no planting assistance. A fallow signal alone is not evidence of a problem or violation.';
      base.unknowns = ['Independent confirmation of physical field condition', 'Legal ownership, which is not established by this register'];
      base.recommendation = 'Record the reported intention and let the officer close the assistance enquiry. Do not override the cultivator’s choice.';
      base.nextAction = 'Officer reviews the explanation and decides whether to close the enquiry.';
      base.proposedTask.title = 'Review planned-fallow explanation';
      base.proposedTask.checks = ['Review the cultivator report', 'Record the closure decision without a recovery claim'];
      base.decision = 'close_case';
    } else {
      const visit = state.investigation.fieldVerification;
      if (!visit || visit.verified !== true) throw new Error('A field verification is required before recommending closure of the recent-planting enquiry.');
      base.title = 'Recent planting: enquiry resolved';
      base.summary = 'The 11 May extension visit confirms planting on 7 May. The last usable observation was 4 May, before planting.';
      base.verified = [visit.note];
      base.unknowns = ['Harvest outcome and economic impact have not been measured', 'Legal ownership is not established'];
      base.recommendation = 'Close the outdated-image enquiry after officer review. The planting occurred before assistance and is not programme recovery.';
      base.nextAction = 'Officer reviews the dated field evidence and closes the enquiry.';
      base.proposedTask.title = 'Review confirmed recent planting';
      base.proposedTask.checks = ['Compare the image, reported planting and visit dates', 'Close without attributing existing planting to programme support'];
      base.decision = 'close_case';
    }
    return base;
  }
  M.createCase = function (scenarioId) {
    const scenario = M.getScenario(scenarioId);
    if (!scenario) throw new Error('Unknown investigation scenario.');
    return { id: scenario.caseId, scenarioId, parcelId: scenario.parcelId, stage: 'mapping', status: 'mapping',
      observationIndex: 3, scenarioDate: M.scenarioDate, assessment: null, investigation: null, brief: null,
      owner: scenario.owner, nextAction: 'Locate the parcel and check its cultivator-register match.',
      history: [], processedEvents: [], harvestTonnes: null, roi: null, ruleVersion: 'MHR-investigation-v2' };
  };
  M.transition = function (state, event) {
    const input = typeof event === 'string' ? { type: event } : event;
    if (!input || !input.type) throw new Error('An investigation event is required.');
    if (input.id && state.processedEvents.includes(input.id)) return state;
    const scenario = M.getScenario(state.scenarioId);
    if (!scenario) throw new Error('Unknown investigation scenario.');
    const parcel = M.getParcel(state.parcelId);
    const registry = parcel.registry || {};
    const next = copy(state);
    const requireStage = stages => { if (!stages.includes(state.stage)) throw new Error('Cannot ' + input.type + ' while the case is ' + state.stage + '.'); };
    const log = (title, detail, owner, sourceIds = []) => next.history.push({ type: input.type, date: next.scenarioDate, title, detail, owner, sourceIds });
    switch (input.type) {
      case 'map':
        requireStage(['mapping']);
        next.stage = 'mapped';
        next.nextAction = 'Compare the observation sequence with the expected planting interval.';
        log('Parcel context assembled', registry.matched ? 'Illustrative boundary and GPX record linked to a cultivator record for contact. Legal ownership is not established.' : 'Cultivator match is unresolved. Contact must wait for an authorized match.', 'Mapping agent', [registry.boundaryId, registry.gpxId, registry.recordId].filter(Boolean));
        break;
      case 'compare':
        requireStage(['mapped']);
        next.assessment = M.assessParcel(state.parcelId, state.observationIndex);
        next.stage = 'observed';
        next.nextAction = next.assessment.canContact ? 'Ask the authorized cultivator about planting status and intention.' : 'Resolve the cultivator match before any contact.';
        log('Observation sequence assessed', next.assessment.reason, 'Evidence agent', next.assessment.supportedSources);
        break;
      case 'investigate':
        requireStage(['observed']);
        if (!state.assessment.canContact) throw new Error('An authorized cultivator match is required before contact.');
        if (!scenario.investigation || scenario.investigation.consent !== true || scenario.investigation.contactAuthorized !== true) throw new Error('Authorized contact and a recorded response are required.');
        next.investigation = { contact: copy(scenario.investigation), fieldVerification: null };
        next.assessment = M.assessParcel(state.parcelId, state.observationIndex, next.investigation);
        next.stage = 'investigated';
        next.nextAction = scenario.id === 'recent' ? 'Reconcile the newer planting report with the separate extension follow-up record.' : 'Prepare a brief separating observations, self-reports and unknowns.';
        log('Cultivator explanation recorded', scenario.investigation.quote + ' This is a self-report.', 'Investigation agent', [scenario.investigation.id]);
        break;
      case 'brief':
        requireStage(['investigated', 'on_hold']);
        if (scenario.id === 'recent') {
          if (!scenario.fieldVerification || scenario.fieldVerification.verified !== true) throw new Error('Verified extension follow-up is required before a closure brief.');
          next.investigation.fieldVerification = copy(scenario.fieldVerification);
          next.scenarioDate = scenario.fieldVerification.observedAt;
          next.assessment = M.assessParcel(state.parcelId, state.observationIndex, next.investigation);
          log('Extension follow-up reconciled', scenario.fieldVerification.note, 'Evidence agent', [scenario.fieldVerification.id]);
        }
        next.brief = createBrief(next, scenario);
        next.stage = 'awaiting_review';
        next.nextAction = next.brief.nextAction;
        log('Brief ready for officer review', next.brief.recommendation, 'Briefing agent', next.brief.sourceIds);
        break;
      case 'approve_review':
        requireStage(['awaiting_review']);
        if (!state.brief || state.brief.decision !== 'assign_review') throw new Error('This brief does not request an extension-review assignment.');
        next.stage = 'review_assigned';
        next.brief.proposedTask.status = 'assigned';
        next.brief.proposedTask.assignedTo = 'Extension officer';
        next.owner = 'Extension officer';
        next.nextAction = 'Complete the evidence checks and return findings. No equipment, spending or production outcome has been authorized.';
        log('Officer assigns extension review', 'The proposed investigation task is assigned to the extension officer. This is not intervention approval.', scenario.owner, [next.brief.proposedTask.id]);
        break;
      case 'close':
        requireStage(['awaiting_review']);
        if (!state.brief || state.brief.decision !== 'close_case') throw new Error('This unresolved barrier requires further review, not automatic closure.');
        next.stage = 'closed';
        next.brief.proposedTask.status = 'closed';
        next.nextAction = scenario.id === 'fallow' ? 'Enquiry closed with the cultivator’s reported intention recorded. No recovery or violation is claimed.' : 'Enquiry closed using dated planting evidence. Existing planting is not programme recovery.';
        log('Officer closes the enquiry', next.nextAction, scenario.owner, state.brief.sourceIds);
        break;
      case 'hold':
        requireStage(['awaiting_review']);
        next.stage = 'on_hold';
        next.nextAction = 'Officer requests clarification. The case remains open and no action is assigned.';
        log('Officer holds the decision', input.reason || 'Further clarification is requested before a decision.', scenario.owner);
        break;
      default: throw new Error('Unknown investigation event: ' + input.type);
    }
    next.status = next.stage;
    if (input.id) next.processedEvents.push(input.id);
    return next;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(globalThis);
