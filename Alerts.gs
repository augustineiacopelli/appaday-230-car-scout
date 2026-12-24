/* Car Scout Alerts.gs (optional). Reads ONLY messages under the Gmail label you name, using read-only Gmail access.
   Add the Gmail service (Services > Gmail API) and use appsscript-alerts.json so Google asks for nothing wider. */
function readAlerts_(w, doc, run, date) {
  var settings = CS.cleanSettings(doc.settings), profile = CS.cleanProfile(doc.profile);
  var labels = (Gmail.Users.Labels.list('me').labels) || [];
  var label = labels.filter(function (l) { return l.name.toLowerCase() === settings.alertLabel.toLowerCase(); })[0];
  if (!label) { run.alertError = 'No Gmail label named ' + settings.alertLabel + ' was found.'; return; }
  w.seenAlerts = w.seenAlerts || [];
  var msgs = (Gmail.Users.Messages.list('me', { labelIds: [label.id], maxResults: 25 }).messages) || [];
  var fresh = msgs.filter(function (m) { return w.seenAlerts.indexOf(m.id) < 0; }).slice(0, 10);
  var added = 0;
  for (var i = 0; i < fresh.length; i++) {
    if (CS.monthlyCapLeft(w.usage, date.slice(0, 7), settings.capDollars) <= 0) break;
    var msg = Gmail.Users.Messages.get('me', fresh[i].id, { format: 'full' });
    var text = alertText_(msg.payload).slice(0, 20000);
    if (text) {
      var r = claudeJson_(CS.EXTRACT_PROMPT, 'Car alert email:\n' + text, CS.EXTRACT_SCHEMA, w.usage, settings);
      if (r.error) { run.alertError = 'Alert emails could not be read: ' + r.error; return; }
      (r.data.cars || []).slice(0, 20).forEach(function (c) {
        var facts = CS.factsFromExtract(c, +date.slice(0, 4), profile, 'alert');
        if (!facts.make) return;
        var id = CS.carId(facts);
        if (w.cars[id] && w.cars[id].facts.source === 'autodev') return;
        w.cars[id] = CS.diffCar(w.cars[id] || null, facts, { date: date, firstRun: false, searchId: 'alert' });
        added++;
      });
    }
    w.seenAlerts.push(fresh[i].id);
  }
  w.seenAlerts = w.seenAlerts.slice(-300);
  run.alertCars = added;
}
function alertText_(part) {
  var plain = [], html = [];
  (function walk(p) {
    if (!p) return;
    if (p.body && p.body.data) {
      var bytes = typeof p.body.data === 'string' ? Utilities.base64DecodeWebSafe(p.body.data) : p.body.data;
      var s = Utilities.newBlob(bytes).getDataAsString();
      if (p.mimeType === 'text/plain') plain.push(s); else if (p.mimeType === 'text/html') html.push(s);
    }
    (p.parts || []).forEach(walk);
  })(part);
  if (plain.join('').trim()) return plain.join('\n');
  return html.join('\n').replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<a [^>]*href="(https?:[^"]+)"[^>]*>/gi, ' $1 ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s{2,}/g, ' ');
}
