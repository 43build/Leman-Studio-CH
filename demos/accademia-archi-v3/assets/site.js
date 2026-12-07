/* Accademia d'Archi, site v3. Script commun : menu mobile, agenda, formulaires, galerie. */
(function () {
  'use strict';

  /* Menu mobile */
  var burger = document.querySelector('.burger'), mnav = document.getElementById('mnav');
  if (burger && mnav) {
    burger.addEventListener('click', function () {
      var open = mnav.hidden;
      mnav.hidden = !open;
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    });
  }

  /* Années d'enseignement, calculées depuis l'année de fondation */
  document.querySelectorAll('[data-since]').forEach(function (el) {
    var n = new Date().getFullYear() - parseInt(el.getAttribute('data-since'), 10);
    if (n > 0) el.textContent = n;
  });

  /* Agenda : dates passées grisées, prochaine date signalée */
  var now = new Date();
  var today = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
  var nextDone = false;
  document.querySelectorAll('ul.dates').forEach(function (ul) {
    var limit = parseInt(ul.getAttribute('data-upcoming'), 10) || 0, shown = 0, localNext = false;
    ul.querySelectorAll('li[data-date]').forEach(function (li) {
      var end = li.getAttribute('data-end') || li.getAttribute('data-date');
      if (end < today) { li.classList.add('past'); return; }
      shown++;
      if (limit && shown > limit) { li.classList.add('later'); return; }
      if ((limit && !localNext) || (!limit && !nextDone)) {
        li.classList.add('next');
        var t = li.querySelector('.t');
        if (t && !t.querySelector('em.nx')) {
          var em = document.createElement('em'); em.className = 'nx'; em.textContent = 'Prochaine date';
          var sm = t.querySelector('small');
          if (sm) t.insertBefore(em, sm); else t.appendChild(em);
        }
        if (limit) localNext = true; else nextDone = true;
      }
    });
    var empty = ul.parentNode.querySelector('[data-empty]');
    if (empty && shown === 0) { empty.hidden = false; ul.hidden = true; }
  });
  /* Les mois entièrement passés sont repliés à la fin de la liste */
  var pastMonths = [];
  document.querySelectorAll('.month').forEach(function (m) {
    if (!m.querySelector('li:not(.past)')) pastMonths.push(m);
  });
  if (pastMonths.length) {
    var holder = pastMonths[0].parentNode, box = document.createElement('details');
    box.className = 'plus past-months';
    box.innerHTML = '<summary>Voir les dates passées de la saison</summary>';
    pastMonths.forEach(function (m) { box.appendChild(m); });
    holder.appendChild(box);
  }

  /* Formulaires : contrôle des champs, puis envoi.
     Si l'attribut data-endpoint est renseigné, l'envoi passe par ce service.
     Sinon, la messagerie de la personne s'ouvre avec le message prêt. */
  function frDate(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); return m ? m[3] + '.' + m[2] + '.' + m[1] : v; }
  document.querySelectorAll('form.mailform').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true, first = null;
      f.querySelectorAll('[required]').forEach(function (el) {
        var v = (el.value || '').trim();
        var good = el.type === 'checkbox' ? el.checked : (v !== '' && (el.type !== 'email' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)));
        el.setAttribute('aria-invalid', good ? 'false' : 'true');
        if (el.type === 'checkbox') el.parentNode.style.color = good ? '' : '#B3261E';
        if (!good) { ok = false; if (!first) first = el; }
      });
      var err = f.querySelector('.msg-err'), sent = f.querySelector('.msg-ok'), fail = f.querySelector('.msg-fail');
      if (!ok) { if (err) err.hidden = false; first.focus(); return; }
      if (err) err.hidden = true;
      var lines = [], fields = [], replyTo = '';
      f.querySelectorAll('[data-label]').forEach(function (el) {
        var v = '';
        if (el.tagName === 'FIELDSET') {
          var c = [];
          el.querySelectorAll('input:checked').forEach(function (i) { c.push(i.value); });
          v = c.join(', ');
        } else if (el.type === 'checkbox') { v = el.checked ? 'oui' : ''; }
        else if (el.type === 'date') { v = frDate(el.value); }
        else { v = (el.value || '').trim(); }
        if (el.type === 'email' && v) replyTo = v;
        if (v) { lines.push(el.getAttribute('data-label') + ' : ' + v); fields.push({ label: el.getAttribute('data-label'), value: v }); }
      });
      var subject = f.getAttribute('data-subject'), body = lines.join('\n');
      var mailto = 'mailto:' + f.getAttribute('data-to') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      var byMail = f.querySelector('.msg-mail') || sent;
      function hideAll() { [sent, fail, f.querySelector('.msg-mail')].forEach(function (m) { if (m) m.hidden = true; }); }
      function openMail() { hideAll(); location.href = mailto; if (byMail) byMail.hidden = false; }
      var endpoint = f.getAttribute('data-endpoint');
      if (!endpoint) { openMail(); return; }
      /* Envoi par le service du site. Le message « votre messagerie s'est ouverte » n'apparaît
         qu'en cas d'échec (service absent, non configuré ou en panne), pour ne perdre aucune demande. */
      var hp = f.querySelector('[name=website]');
      var btn = f.querySelector('[type=submit]'); btn.disabled = true; hideAll();
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ subject: subject, fields: fields, replyTo: replyTo, website: hp ? hp.value : '' }) })
        .then(function (r) {
          if ([404, 405, 501, 503].indexOf(r.status) !== -1) { openMail(); return; }
          if (!r.ok) throw new Error('envoi');
          if (sent) sent.hidden = false;
          f.reset();
        })
        .catch(function () {
          /* Échec de l'envoi : on ne perd pas la demande, la messagerie s'ouvre avec le message prêt */
          if (f.querySelector('.msg-mail')) { openMail(); }
          else if (fail) { fail.hidden = false; }
        })
        .then(function () { btn.disabled = false; });
    });
  });

  /* Galerie : agrandissement des photos */
  var links = document.querySelectorAll('.gallery a[data-full]');
  if (links.length && typeof HTMLDialogElement !== 'undefined') {
    var dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.innerHTML = '<button type="button" aria-label="Fermer">&times;</button><img alt=""><p></p>';
    document.body.appendChild(dlg);
    var big = dlg.querySelector('img'), cap = dlg.querySelector('p');
    dlg.querySelector('button').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    links.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        big.src = a.getAttribute('href');
        big.alt = a.querySelector('img').alt;
        cap.textContent = a.getAttribute('data-caption') || '';
        dlg.showModal();
      });
    });
  }
})();
