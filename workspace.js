(function () {
  'use strict';
  const M = window.MHRV2;
  M.initWorkspace = function () {
    const $ = id => document.getElementById(id);
    const {escape:e,date,openDetails,announce} = M.ui;
    const labels = {planted:'Establishment observed',possible_delay:'Possible delay',inconclusive:'Inconclusive',fallow:'Planned fallow reported'};
    const stages = {mapping:'Map & link',mapped:'Compare history',observed:'Investigate',investigated:'Prepare brief',awaiting_review:'Officer review',review_assigned:'Review assigned',closed:'Enquiry closed',on_hold:'Clarification requested'};
    const actions = {mapping:['map','Map & link records'],mapped:['compare','Compare the observations'],observed:['investigate','Review cultivator response'],investigated:['brief','Prepare officer brief'],on_hold:['brief','Return brief to review']};
    let state = M.caseStore.load('delay'), selected = state.parcelId, observationIndex = 3;
    let layer = 'assessment', compare = false, filter = 'all', zoom = 1, timer = null;
    const isSelectedCase = () => selected === state.parcelId;
    const list = values => '<ul class="evidence-list">'+values.map(v=>'<li>'+e(v)+'</li>').join('')+'</ul>';
    function currentInvestigations() { return Object.fromEntries(M.scenarios.map(s => [s.parcelId, M.caseStore.load(s.id).investigation])); }
    function assessments(index = observationIndex) { const investigations=currentInvestigations(); return Object.fromEntries(M.parcels.map(p=>[p.id,M.assessParcel(p.id,index,investigations[p.id])])); }
    function recordLink(parcel) { const r=parcel.registry; return '<div class="source-chain"><span>'+e(r.boundaryId)+'</span><b>↓</b><span>'+e(r.gpxId || 'GPX-DEMO-'+parcel.id)+'</span><b>↓</b><span>'+e(r.recordId || 'No FFRS match')+'</span></div><div class="fact-grid"><div><span>Registered cultivator</span><strong>'+e(r.cultivator)+'</strong></div><div><span>Legal ownership</span><strong>Not established</strong></div><div><span>Tenure</span><strong>'+e(r.tenure)+'</strong></div><div><span>Contact permission</span><strong>'+(r.matched && r.contactAuthorized ? 'Recorded in sample register':'Not established — verify first')+'</strong></div></div><p class="action-hint">Illustrative identifiers. Farm registration is not proof of title.</p>'; }
    function showObservations() {
      const p=M.getParcel(selected), a=assessments()[selected];
      const ground=observationIndex===3?currentInvestigations()[selected]:null;
      const groundRecords=ground?'<h3>Ground evidence received separately</h3><article class="source-detail"><strong>'+e(ground.contact.id)+' ? '+date(ground.contact.observedAt)+'</strong><p>Self-report: '+e(ground.contact.quote)+'</p></article>'+(ground.fieldVerification?'<article class="source-detail"><strong>'+e(ground.fieldVerification.id)+' ? '+date(ground.fieldVerification.observedAt)+'</strong><p>Extension visit: '+e(ground.fieldVerification.note)+'</p></article>':''):'';
      openDetails(p.id+' · Observation provenance','<p>Source path: authorized farm polygon → catalogue search by area and date → quality checks → temporal crop interpretation → locally reviewed planting interval.</p><div class="info-card"><strong>Expected interval: '+date(p.expectedWindow.start)+'–'+date(p.expectedWindow.end)+' 2027</strong><p>'+e(p.expectedWindow.authority)+' · '+e(p.expectedWindow.source)+'. This example calendar is not live agronomic advice.</p></div>'+p.observations.filter((o,i)=>i<=observationIndex).map(o=>'<article class="source-detail"><h3>'+date(o.date)+' · '+e(o.id)+'</h3><p><strong>'+e(o.sensor)+'</strong> · '+e(o.quality.replaceAll('_',' '))+'</p><p>'+e(o.notes)+'</p><p>'+e(o.derivedProduct)+' · '+e(o.modelVersion)+'</p><small>'+e(o.attribution)+'</small></article>').join('')+groundRecords+'<div class="info-card"><strong>Interpretation through '+date(a.evidenceAsOf||a.asOf)+'</strong><p>Imagery cutoff: '+date(a.asOf)+'.</p><p>'+e(a.reason)+'</p></div><p>No real satellite asset or acquisition ID is represented. Use Data & sources to inspect the proposed production providers.</p>','OBSERVATION RECORDS');
    }
    function renderMap() {
      const opts={selectedParcel:selected,observationIndex,layer,assessments:assessments()};
      if(compare) {
        const before=Math.max(0,observationIndex-1);
        $('map-container').innerHTML='<div class="map-comparison"><div class="compare-frame"><span>'+date(M.observationDates[before])+' · assessment</span>'+M.renderMap({...opts,observationIndex:before,assessments:assessments(before)})+'</div><div class="compare-frame"><span>'+date(M.observationDates[observationIndex])+' · assessment</span>'+M.renderMap(opts)+'</div></div>';
      } else $('map-container').innerHTML=M.renderMap(opts);
      $('map-container').style.transform='scale('+zoom+')';
      $('compare-toggle').setAttribute('aria-pressed',String(compare));
      $('layer-toggle').setAttribute('aria-pressed',String(layer==='assessment'));
      $('layer-toggle').textContent=layer==='assessment'?'Assessment layer':'Boundaries only';
      $('map-source-text').textContent=compare?'Same illustrative backdrop · compare authored assessment layers':'Illustrative field backdrop · dated layers are authored observations';
    }
    function renderFields() {
      const all=assessments(), query=$('field-search').value.toLowerCase();
      const fields=M.parcels.filter(p=>(p.id+' '+p.name).toLowerCase().includes(query) && (filter==='all' || ['possible_delay','inconclusive'].includes(all[p.id].classification)));
      $('field-list').innerHTML=fields.length?fields.map(p=>'<button class="field-item '+(selected===p.id?'is-active':'')+'" data-select-parcel="'+p.id+'" aria-pressed="'+(selected===p.id)+'"><span class="field-thumbnail" aria-hidden="true"><svg viewBox="'+M.parcelShape(p.id).viewBox+'"><image href="assets/rice-fields.png" width="1672" height="941"/><polygon points="'+M.parcelShape(p.id).points+'" fill="#ffffff33" stroke="white" stroke-width="25"/></svg></span><span class="field-item-copy"><strong>'+e(p.id+' · '+p.name)+'</strong><span>'+p.areaHa+' ha · Rice</span><small><i class="status-dot status-'+all[p.id].classification+'"></i>'+labels[all[p.id].classification]+'</small></span></button>').join(''):'<p class="empty-state">No fields match this search.</p>';
      const totals={planted:0,possible_delay:0,inconclusive:0,fallow:0}; Object.values(all).forEach(a=>totals[a.classification]+=a.areaHa);
      $('portfolio-bar').innerHTML='<div class="portfolio-stat"><span>Cluster in view</span><strong>60 <small>ha / 6 plots</small></strong></div>'+Object.entries(totals).map(([key,value])=>'<div class="portfolio-stat"><span><i class="status-dot status-'+key+'"></i>'+labels[key]+'</span><strong>'+value+' <small>ha</small></strong></div>').join('');
      document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
    }
    function renderTimeline() {
      const p=M.getParcel(selected), a=assessments()[selected];
      $('selected-plot-title').textContent=p.id+' · '+p.name;
      $('selected-plot-subtitle').textContent=p.areaHa+' ha · '+(p.registry.matched?'Cultivator record linked':'Cultivator match unresolved');
      $('timeline-context').textContent='Image records through '+date(M.observationDates[observationIndex])+' 2027';
      $('date-controls').innerHTML=p.observations.map((o,i)=>'<button class="date-button" data-date="'+i+'" aria-pressed="'+(i===observationIndex)+'"><span>'+date(o.date)+'</span><small>'+e(o.sensor.includes('radar')?'S1 · radar':'S2 · optical')+'</small><span class="quality-badge '+(o.quality==='usable'?'usable':'limited')+'">'+(o.quality==='usable'?'Usable':o.quality==='cloud_obscured'?'Cloud gap':'Ambiguous')+'</span></button>').join('');
      $('temporal-title').textContent=labels[a.classification];
      $('temporal-evidence').innerHTML='<div class="observation-sequence">'+p.observations.map((o,i)=>'<div class="observation-cell '+(i>observationIndex?'future':'')+'"><span>'+date(o.date)+'</span><i class="signal-dot '+(o.quality!=='usable'?'unknown':o.plantingSignal==='established'?'established':'bare')+'"></i><strong>'+(i>observationIndex?'Later record':o.quality!=='usable'?'No reliable reading':o.plantingSignal==='established'?'Established':'No establishment signal')+'</strong></div>').join('')+'</div><div class="planting-window"><span>Expected local planting interval</span><strong>20 Apr–4 May</strong></div><p class="assessment-reason">'+e(a.reason)+'</p>'+(a.evidenceAsOf && a.evidenceAsOf>a.asOf?'<p class="info-card">Later ground evidence: '+date(a.evidenceAsOf)+' extension visit. The image record itself has not changed.</p>':'');
    }
    function observationSummary(p,a) {
      return '<div class="info-card"><span class="status-pill status-'+a.classification+'">'+labels[a.classification]+'</span><p>'+e(a.reason)+'</p><div class="fact-grid"><div><span>Usable records</span><strong>'+a.usableCount+' of 4</strong></div><div><span>Latest usable image</span><strong>'+date(a.latestUsableDate)+'</strong></div><div><span>Planting interval</span><strong>20 Apr–4 May</strong></div><div><span>Review date</span><strong>10 May 2027</strong></div></div></div><button class="text-link" data-inspect-observations>Inspect every observation ↗</button>';
    }
    function renderReview() {
      const p=M.getParcel(selected), active=isSelectedCase(), scenario=M.getScenario(state.scenarioId);
      const step={mapping:0,mapped:1,observed:2,investigated:3,awaiting_review:4,review_assigned:4,closed:4,on_hold:4}[state.stage];
      $('stage-tag').textContent=active?stages[state.stage]:'Field context';
      $('stage-progress').innerHTML=['Map','Compare','Investigate','Brief'].map((title,i)=>'<span class="stage-step '+(i<step?'is-done':i===step?'is-active':'')+'"><b>'+(i<step?'✓':i+1)+'</b>'+title+'</span>').join('');
      document.querySelectorAll('[data-case]').forEach(b=>b.setAttribute('aria-pressed',String(active && b.dataset.case===state.scenarioId)));
      $('primary-action').hidden=false; $('officer-actions').innerHTML='';
      $('play-review').hidden=!!timer || !active || !actions[state.stage]; $('pause-review').hidden=!timer;
      $('review-panel-title').textContent=active?scenario.title:p.name;
      if(!active) {
        const a=assessments()[selected];
        $('review-content').innerHTML=observationSummary(p,a)+'<h4>Record linkage</h4>'+recordLink(p)+'<p class="info-card">'+(p.registry.matched?'No planting-delay case is raised for this field at the latest observation date.':'Resolve the cultivator match with the LGU. Do not contact an assumed owner or infer a delay from incomplete imagery.')+'</p>';
        $('primary-action').textContent='Return to selected investigation';
        $('action-hint').textContent='Inspecting '+selected+'. The active case remains '+state.parcelId+'.';
        return;
      }
      let content='';
      if(state.stage==='mapping' || state.stage==='mapped') {
        content='<p>'+e(scenario.description)+'</p>'+recordLink(p);
        if(state.stage==='mapped') content+='<div class="info-card"><strong>Boundary and cultivator context assembled</strong><p>Next, inspect four dated observations. The current map is an overview; the evidence agent still needs the time sequence.</p></div>';
        else content+='<div class="info-card"><strong>Start with the right location</strong><p>Use an authorized farm polygon to search imagery by area and date. Link the farm registration separately.</p></div>';
      } else if(state.stage==='observed') content=observationSummary(p,state.assessment)+'<h4>The next question</h4><p>Did the cultivator intend to plant, already plant after the image, change crops, or choose to rest this field?</p><p class="action-hint">The response below is an authored case record. No live call is placed.</p>';
      else if(state.stage==='investigated') {
        const report=state.investigation.contact;
        content='<span class="status-pill">Cultivator report · '+date(report.observedAt)+'</span><blockquote class="report-quote">“'+e(report.quote)+'”<cite>'+e(report.respondent)+'</cite></blockquote><div class="fact-grid"><div><span>Intent</span><strong>'+e(report.intent.replaceAll('_',' '))+'</strong></div><div><span>Assistance requested</span><strong>'+(report.assistanceRequested?'Yes':'No')+'</strong></div><div><span>Evidence level</span><strong>Self-reported</strong></div><div><span>Cause independently verified</span><strong>No</strong></div></div><div class="info-card"><strong>'+(state.scenarioId==='recent'?'A newer record needs checking':'Keep the explanation separate from proof')+'</strong><p>'+e(state.nextAction)+'</p></div>';
        if(state.scenarioId==='recent') content+='<p class="action-hint">Next step brings in a separately dated 11 May extension visit. The older satellite record is not rewritten.</p>';
      } else if(state.brief) {
        const b=state.brief;
        content='<h4>'+e(b.title)+'</h4><p>'+e(b.summary)+'</p><section class="brief-section"><span class="small-label">OBSERVED</span>'+list(b.observations)+'</section><section class="brief-section"><span class="small-label">REPORTED BY CULTIVATOR</span>'+list(b.reported)+'</section>'+(b.verified.length?'<section class="brief-section"><span class="small-label">VERIFIED · EXTENSION VISIT 11 MAY</span>'+list(b.verified)+'</section>':'')+'<section class="brief-section"><span class="small-label">STILL UNKNOWN</span>'+list(b.unknowns)+'</section><div class="info-card"><strong>Recommendation</strong><p>'+e(b.recommendation)+'</p></div><section class="brief-section"><span class="small-label">'+(state.stage==='review_assigned'?'ASSIGNED REVIEW':'PROPOSED OFFICER CHECKLIST')+'</span>'+list(b.proposedTask.checks)+'</section><p class="action-hint">Evidence references: '+b.sourceIds.map(e).join(' · ')+'</p>';
        if(state.stage==='awaiting_review') $('officer-actions').innerHTML='<p><strong>Officer decision required</strong></p><button class="button officer-button" data-decision="'+(b.decision==='assign_review'?'approve_review':'close')+'">'+(b.decision==='assign_review'?'Assign extension review':'Close this enquiry')+'</button><button class="plain-button" data-decision="hold">Request clarification</button>';
        if(state.stage==='closed'||state.stage==='review_assigned') content+='<div class="info-card"><strong>'+stages[state.stage]+'</strong><p>'+e(state.nextAction)+'</p></div>';
      }
      $('review-content').innerHTML=content;
      const action=actions[state.stage]; $('primary-action').hidden=!action;
      if(action) $('primary-action').textContent=action[1];
      $('action-hint').textContent=state.stage==='awaiting_review'?'The guided sequence stops here. Only your explicit decision assigns review or closes the enquiry.':state.nextAction;
    }
    function render() {
      renderFields(); renderMap(); renderTimeline(); renderReview();
      $('case-owner').textContent=state.id+' · Owner: '+state.owner;
      $('outcome-ledger').innerHTML='<div><span>Case status</span><strong>'+stages[state.stage]+'</strong></div><div><span>Verified additional production</span><strong>Not established</strong></div><div><span>ROI</span><strong>Not measured</strong></div>';
      $('print-brief').disabled=!state.brief;
    }
    function pause() { clearTimeout(timer); timer=null; $('play-review').hidden=!isSelectedCase()||!actions[state.stage]; $('pause-review').hidden=true; }
    function selectParcel(id) {
      pause(); selected=id; zoom=1;
      const scenario=M.scenarios.find(s=>s.parcelId===id);
      if(scenario) state=M.caseStore.load(scenario.id);
      render();
    }
    function advance(event) { state=M.caseStore.saveEvent(state.scenarioId,event); render(); $('review-content').scrollTop=0; announce(stages[state.stage]+'. '+state.nextAction); }
    function playStep() {
      const action=actions[state.stage];
      if(!action) { pause(); renderReview(); return; }
      advance(action[0]);
      if(actions[state.stage]) timer=setTimeout(playStep,3400); else { pause(); renderReview(); }
    }
    function play() { if(timer || !isSelectedCase() || !actions[state.stage])return; timer=setTimeout(playStep,650); renderReview(); }
    $('primary-action').addEventListener('click',()=>{ pause(); if(!isSelectedCase()) {selected=state.parcelId;render();} else if(actions[state.stage])advance(actions[state.stage][0]); });
    $('play-review').addEventListener('click',play); $('pause-review').addEventListener('click',pause);
    $('reset-case').addEventListener('click',()=>{pause();state=M.caseStore.reset(state.scenarioId);selected=state.parcelId;observationIndex=3;render();announce('Current case reset.');});
    document.querySelectorAll('[data-case]').forEach(b=>b.addEventListener('click',()=>selectParcel(M.getScenario(b.dataset.case).parcelId)));
    $('field-list').addEventListener('click',event=>{const button=event.target.closest('[data-select-parcel]');if(button)selectParcel(button.dataset.selectParcel);});
    $('map-container').addEventListener('click',event=>{const field=event.target.closest('[data-parcel]');if(field)selectParcel(field.dataset.parcel);});
    $('map-container').addEventListener('keydown',event=>{const field=event.target.closest('[data-parcel]');if(field&&['Enter',' '].includes(event.key)){event.preventDefault();selectParcel(field.dataset.parcel);$('review-panel-title').setAttribute('tabindex','-1');$('review-panel-title').focus({preventScroll:true});}});
    $('field-search').addEventListener('input',renderFields);
    document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;renderFields();}));
    $('date-controls').addEventListener('click',event=>{const b=event.target.closest('[data-date]');if(b){observationIndex=Number(b.dataset.date);render();announce('Viewing observation history through '+date(M.observationDates[observationIndex])+'. Case investigation uses the complete sequence.');}});
    $('compare-toggle').addEventListener('click',()=>{compare=!compare;zoom=1;renderMap();});
    $('layer-toggle').addEventListener('click',()=>{layer=layer==='assessment'?'boundaries':'assessment';renderMap();});
    $('zoom-in').addEventListener('click',()=>{zoom=Math.min(2,zoom+.25);renderMap();});
    $('zoom-out').addEventListener('click',()=>{zoom=Math.max(1,zoom-.25);renderMap();});
    $('zoom-reset').addEventListener('click',()=>{zoom=1;renderMap();});
    $('observation-source').addEventListener('click',showObservations); $('open-observation-records').addEventListener('click',showObservations);
    $('review-content').addEventListener('click',event=>{if(event.target.closest('[data-inspect-observations]'))showObservations();});
    $('officer-actions').addEventListener('click',event=>{const b=event.target.closest('[data-decision]');if(b){pause();advance(b.dataset.decision);}});
    $('case-history').addEventListener('click',()=>openDetails(state.id+' · Case history',state.history.length?state.history.map(h=>'<article class="history-item"><span>'+date(h.date)+' · '+e(h.owner)+'</span><h3>'+e(h.title)+'</h3><p>'+e(h.detail)+'</p><small>'+h.sourceIds.map(e).join(' · ')+'</small></article>').join(''):'<p>No steps completed yet. Begin by mapping the parcel and linking the cultivator record.</p>','AUDIT TRAIL'));
    $('expand-workspace').addEventListener('click',()=>{const expanded=$('gis-shell').classList.toggle('is-expanded');document.body.classList.toggle('workspace-expanded',expanded);$('expand-workspace').setAttribute('aria-label',expanded?'Close expanded workspace':'Expand workspace');});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('detail-dialog').open){$('gis-shell').classList.remove('is-expanded');document.body.classList.remove('workspace-expanded');$('expand-workspace').setAttribute('aria-label','Expand workspace');}});
    $('print-brief').addEventListener('click',()=>{
      if(!state.brief)return; const b=state.brief;
      $('print-content').innerHTML='<h1>Harvest · Officer review brief</h1><p>'+e(state.id)+' / '+e(state.parcelId)+' / '+date(state.scenarioDate)+' 2027</p><p>Status: '+e(stages[state.stage])+' · Owner: '+e(state.owner)+'</p><h2>'+e(b.title)+'</h2><p>'+e(b.summary)+'</p><h3>Observed</h3>'+list(b.observations)+'<h3>Reported</h3>'+list(b.reported)+'<h3>Verified</h3>'+list(b.verified)+'<h3>Unknowns</h3>'+list(b.unknowns)+'<h3>Recommendation</h3><p>'+e(b.recommendation)+'</p><h3>Review checks</h3>'+list(b.proposedTask.checks)+'<p>Sources: '+b.sourceIds.map(e).join(', ')+'</p><p>Authored demonstration records. No real contact or allocation has occurred. Production and ROI are not established.</p>';
      window.print();
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    M.workspace={getState:()=>JSON.parse(JSON.stringify(state)), getView:()=>({selected,observationIndex,layer,compare,zoom}), play,pause};
    render();
  };
})();
