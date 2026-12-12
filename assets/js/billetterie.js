/*
 * Billetterie DevFest Lomé 2026, paiement par le widget Passerelle
 * (https://docs.passerelle.abecedaire.tg/guides/widget).
 *
 * Le site est statique : le widget est utilisé en « mode simple », le montant
 * est fixé par cette page. Un visiteur peut le modifier dans son navigateur :
 * avant de valider un billet à l'accueil, vérifier dans Boussole (tableau de
 * bord Passerelle) que la transaction est « réussie » et que son montant
 * correspond au billet (100 F jour 1).
 *
 * Jour 2 en entrée libre, sans billet (décision 2026-12-12) : la page
 * jour-2 n'a plus de formulaire ni de paiement.
 * Jour 1 terminé le 2026-12-12 : paiement désactivé, la page jour-1 n'a
 * plus de formulaire. Ce script n'affiche plus que les billets déjà payés.
 */
(function () {
  "use strict";

  // ---------------------------------------------------------------------
  // Configuration : seule partie à modifier.
  // Clé publique du widget : Boussole → Développeurs → Widget.
  //   pk_test_… : paiements simulés (essais) ;
  //   pk_live_… : paiements réels, après avoir ajouté
  //               https://devfest.gdglome.org dans « Domaines autorisés ».
  // ---------------------------------------------------------------------
  var PASSERELLE_KEY = "pk_live_HBEglow4kbp3fjsZ4Bjc70Le";

  var TICKETS = {
    "jour-1": {
      code: "J1",
      label: "Confirmation de présence — Jour 1",
      amount: 100,
      days: ["jour-1"],
      description: "DevFest Lomé 2026 · Confirmation de présence Jour 1 (12 déc.)"
    },
    // Plus vendu (Jour 2 gratuit depuis le 2026-12-12) : gardé pour afficher
    // les billets Jour 2 déjà payés sur cet appareil.
    "jour-2": {
      code: "J2",
      label: "Réservation — Jour 2",
      amount: 4900,
      days: ["jour-2"],
      description: "DevFest Lomé 2026 · Réservation Jour 2 (13 déc.)"
    }
  };

  var STORAGE_KEY = "devfest-lome-2026-billets";
  var EVENT_ID = "devfest-lome-2026";

  function keyIsConfigured() {
    return /^pk_(test|live)_/.test(PASSERELLE_KEY) && PASSERELLE_KEY.indexOf("A_REMPLACER") === -1;
  }

  function formatXof(amount) {
    return amount.toLocaleString("fr-FR").replace(/ | /g, " ") + " F CFA";
  }

  function randomSuffix() {
    var alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var out = "";
    var bytes = new Uint8Array(6);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    for (var j = 0; j < bytes.length; j++) out += alphabet[bytes[j] % alphabet.length];
    return out;
  }

  function newReference(ticket) {
    return "DF26-" + ticket.code + "-" + randomSuffix();
  }

  function readTickets() {
    try {
      var list = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function saveTicket(entry) {
    try {
      var list = readTickets().filter(function (t) {
        return t.reference !== entry.reference;
      });
      list.unshift(entry);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 10)));
    } catch (err) {
      // Stockage indisponible (navigation privée) : le billet reste affiché.
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function ticketCard(entry) {
    var ticket = TICKETS[entry.ticket];
    var card = el("article", "card ticket-pass");
    card.appendChild(el("p", "ticket-pass-badge", entry.sandbox ? "Billet de test" : "Billet confirmé"));
    card.appendChild(el("h3", "", ticket ? ticket.label : entry.ticket));
    var dl = el("dl", "ticket-pass-lines");
    [
      ["Nom", entry.name],
      ["Téléphone", entry.phone],
      ["E-mail", entry.email],
      ["Montant", formatXof(entry.amount)],
      ["Référence", entry.reference],
      ["Code de paiement", entry.code]
    ].forEach(function (row) {
      if (!row[1]) return;
      dl.appendChild(el("dt", "", row[0]));
      dl.appendChild(el("dd", "", row[1]));
    });
    card.appendChild(dl);
    card.appendChild(
      el(
        "p",
        "ticket-pass-note",
        "Présentez cette page (ou une capture d'écran) et votre pièce d'identité à l'accueil. " +
          "L'équipe vérifie le code de paiement dans la liste des participants."
      )
    );
    return card;
  }

  // -------------------------------------------------------------------
  // Billets déjà pris sur cet appareil (page Billetterie et pages dédiées)
  // -------------------------------------------------------------------
  // shownReference : billet déjà affiché en grand juste après le paiement.
  function paintSavedTickets(shownReference) {
    var holder = document.querySelector("[data-saved-tickets]");
    if (!holder) return;
    var list = readTickets().filter(function (t) {
      return t.reference !== shownReference;
    });
    holder.innerHTML = "";
    if (!list.length) {
      holder.hidden = true;
      return;
    }
    holder.hidden = false;
    holder.appendChild(el("h2", "section-title", shownReference ? "vos autres billets" : "vos billets"));
    holder.appendChild(el("p", "page-intro", "Billets payés depuis cet appareil."));
    var grid = el("div", "ticket-pass-grid");
    list.forEach(function (entry) {
      grid.appendChild(ticketCard(entry));
    });
    holder.appendChild(grid);
  }

  // -------------------------------------------------------------------
  // Formulaire de paiement
  // -------------------------------------------------------------------
  function setStatus(form, kind, message) {
    var box = form.querySelector("[data-ticket-status]");
    if (!box) return;
    box.className = "ticket-status" + (kind ? " is-" + kind : "");
    box.textContent = message || "";
    box.hidden = !message;
  }

  // Couleurs du bouton passerelle : vert rizière et crème de la charte DevFest.
  var BUTTON_STYLE = { background: "#1B6B45", color: "#F7F3E9", size: "l", fullWidth: true };

  function bindForm(form) {
    var ticketId = form.getAttribute("data-ticket-form");
    var ticket = TICKETS[ticketId];
    if (!ticket) return;

    var fallback = form.querySelector("[data-ticket-fallback]");
    var slot = form.querySelector("[data-passerelle-slot]");
    var gdgBox = form.querySelector("[name=gdg]");
    var gdgHint = form.querySelector("[data-gdg-hint]");
    var result = document.querySelector("[data-ticket-result]");

    form.querySelectorAll("[data-ticket-amount]").forEach(function (node) {
      node.textContent = formatXof(ticket.amount);
    });

    if (gdgBox && gdgHint) {
      var syncHint = function () {
        gdgHint.hidden = gdgBox.checked;
      };
      gdgBox.addEventListener("change", syncHint);
      syncHint();
    }

    if (!keyIsConfigured()) {
      if (slot) slot.hidden = true;
      if (fallback) fallback.disabled = true;
      setStatus(form, "info", "Le paiement en ligne ouvre très bientôt. Revenez dans quelques instants.");
      return;
    }

    // Paiement en cours : participant, référence, paiement créé ou non.
    var attempt = null;

    function readAttendee() {
      return {
        name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        phone: form.elements.phone.value.trim(),
        gdgRegistered: gdgBox ? gdgBox.checked : null
      };
    }

    // Renvoyé tel quel dans la transaction (Boussole) et dans le webhook :
    // c'est la liste des participants.
    function fillMetadata(metadata, attendee) {
      metadata.event = EVENT_ID;
      metadata.ticket = ticketId;
      metadata.days = ticket.days;
      metadata.attendeeName = attendee.name;
      metadata.attendeeEmail = attendee.email;
      metadata.attendeePhone = attendee.phone;
      metadata.gdgRegistered = attendee.gdgRegistered;
      return metadata;
    }

    function showTicket(payment) {
      var entry = {
        ticket: ticketId,
        name: attempt.attendee.name,
        email: attempt.attendee.email,
        phone: attempt.attendee.phone,
        amount: payment && payment.amount ? payment.amount : ticket.amount,
        reference: attempt.reference,
        code: payment && payment.code ? payment.code : "",
        sandbox: PASSERELLE_KEY.indexOf("pk_test_") === 0,
        paidAt: new Date().toISOString()
      };
      saveTicket(entry);
      attempt.succeeded = true;
      setStatus(form, "success", "Paiement réussi. Votre billet est affiché ci-dessous.");
      form.reset();
      if (gdgBox && gdgHint) gdgHint.hidden = false;
      if (result) {
        result.innerHTML = "";
        result.appendChild(ticketCard(entry));
        var actions = el("div", "ticket-result-actions");
        var print = el("button", "btn-outline", "Imprimer ou enregistrer en PDF");
        print.type = "button";
        print.addEventListener("click", function () {
          window.print();
        });
        actions.appendChild(print);
        result.appendChild(actions);
        result.hidden = false;
        result.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      paintSavedTickets(entry.reference);
    }

    var callbacks = {
      onPayment: function () {
        if (attempt) attempt.created = true;
        setStatus(form, "info", "Validez le paiement sur votre téléphone (code ou notification de votre opérateur).");
      },
      onSuccess: function (payment) {
        if (attempt) showTicket(payment);
      },
      onFailure: function () {
        setStatus(form, "error", "Le paiement n'a pas abouti. Vous pouvez réessayer depuis la fenêtre ou la fermer.");
      },
      onClose: function (payment) {
        if (fallback) fallback.disabled = false;
        if (!attempt || attempt.succeeded) return;
        if (!payment && !attempt.created) setStatus(form, "", "");
        else if (!payment || payment.status !== "succeeded") {
          setStatus(form, "error", "Paiement non terminé. Aucun billet n'a été émis ; vous pouvez réessayer.");
        }
      }
    };

    function withCallbacks(options) {
      for (var name in callbacks) options[name] = callbacks[name];
      return options;
    }

    // ---------------------------------------------------------------
    // Bouton officiel « Payer avec passerelle. » (v1.js, décembre 2026).
    // Il lit ses options une seule fois, à sa création : metadata et
    // customer sont donc des objets gardés ici et remplis au clic.
    // ---------------------------------------------------------------
    var host = null;

    function innerButton() {
      return host && host.shadowRoot ? host.shadowRoot.querySelector("button") : null;
    }

    function mountButton() {
      if (host && host.parentNode) host.parentNode.removeChild(host);
      var reference = newReference(ticket);
      var metadata = {};
      var customer = {};
      host = document.createElement("div");
      host.className = "ticket-pay-button";
      slot.appendChild(host);

      // Phase de capture : passe avant le bouton (dans son shadow DOM) et
      // bloque l'ouverture du paiement tant que le formulaire est incomplet.
      host.addEventListener(
        "click",
        function (event) {
          var origin = event.composedPath ? event.composedPath()[0] : event.target;
          var onButton = origin && origin.closest && origin.closest("button");
          if (!onButton) return; // lien « Sécurisé par »
          if (!form.reportValidity()) {
            event.stopPropagation();
            event.preventDefault();
            return;
          }
          var attendee = readAttendee();
          fillMetadata(metadata, attendee);
          customer.name = attendee.name;
          customer.email = attendee.email;
          attempt = { attendee: attendee, reference: reference, created: false, succeeded: false };
          setStatus(form, "info", "Fenêtre de paiement ouverte…");
        },
        true
      );

      var options = withCallbacks({
        key: PASSERELLE_KEY,
        amount: ticket.amount,
        description: ticket.description,
        reference: reference,
        metadata: metadata,
        customer: customer
      });
      for (var name in BUTTON_STYLE) options[name] = BUTTON_STYLE[name];
      window.Passerelle.button(host, options);
    }

    var hasButton = slot && window.Passerelle && typeof window.Passerelle.button === "function";
    if (hasButton) {
      mountButton();
      if (fallback) fallback.hidden = true;
      // Après un billet payé, le bouton affiche « Payé » : un nouveau bouton
      // (nouvelle référence) apparaît dès qu'on commence un autre billet.
      form.addEventListener("input", function () {
        if (attempt && attempt.succeeded) {
          attempt = null;
          mountButton();
        }
      });
    } else if (slot) {
      slot.hidden = true;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (hasButton) {
        var btn = innerButton();
        if (btn && !btn.disabled) btn.click();
        return;
      }
      // Secours : ancien v1.js sans Passerelle.button, ou script non chargé.
      if (!form.reportValidity()) return;
      if (typeof window.Passerelle === "undefined") {
        setStatus(form, "error", "Le module de paiement n'a pas pu se charger. Vérifiez votre connexion puis rechargez la page.");
        return;
      }
      var attendee = readAttendee();
      attempt = { attendee: attendee, reference: newReference(ticket), created: false, succeeded: false };
      if (fallback) fallback.disabled = true;
      setStatus(form, "info", "Fenêtre de paiement ouverte…");
      window.Passerelle.open(
        withCallbacks({
          key: PASSERELLE_KEY,
          amount: ticket.amount,
          description: ticket.description,
          reference: attempt.reference,
          metadata: fillMetadata({}, attendee),
          customer: { name: attendee.name, email: attendee.email }
        })
      );
    });
  }

  document.querySelectorAll("[data-ticket-form]").forEach(bindForm);
  paintSavedTickets();
})();
