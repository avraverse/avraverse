/* Avra Realms prototype UI. Local only: no accounts, no network, no strangers.
   All rules live in domain.js; this file only renders and forwards commands. */
(function () {
  "use strict";
  var R = window.AvraRpg;
  var pack = R.LANTERN_SHORE;
  var INVITE_CODE = "LANTERN-1"; // prototype gate only, not security
  var Store = window.AvraRealmsStore;
  var storage = window.localStorage;
  var shared = Store.sharedProfile(storage, document.cookie);
  var state = { account: Store.loadAccount(storage), character: null, scene: null, quest: null, ledger: R.createLedger(), avatarSeed: "maren-1", questIndex: 0 };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function avatarSvg(recipe) {
    var bg = { "pier-dawn": "#274156", "market-dusk": "#4a3049", "archive-green": "#23402f", "ember-night": "#3d2320" }[recipe.background] || "#274156";
    var hair = {
      wave: '<path d="M28 38 Q48 14 68 38 L68 30 Q48 10 28 30 Z"',
      bun: '<circle cx="48" cy="18" r="9"/><path d="M30 36 Q48 18 66 36 L66 30 Q48 14 30 30 Z"',
      short: '<path d="M30 34 Q48 16 66 34 L66 28 Q48 12 30 28 Z"',
      braid: '<path d="M30 36 Q48 16 66 36 L66 28 Q48 12 30 28 Z"/><rect x="62" y="34" width="7" height="34" rx="3"',
      mohawk: '<rect x="43" y="6" width="10" height="30" rx="5"',
      bald: "<path d=\"M30 32 Q48 16 66 32 L66 30 Q48 14 30 30 Z\" opacity=\"0.25\"",
    }[recipe.hair] || "";
    var emblem = {
      lantern: '<rect x="42" y="66" width="12" height="16" rx="3" fill="#f4c95d"/><circle cx="48" cy="74" r="3.5" fill="#fff3cf"/>',
      wave: '<path d="M36 76 Q42 68 48 76 T60 76" stroke="#bfe3e0" stroke-width="4" fill="none"/>',
      ember: '<circle cx="48" cy="74" r="7" fill="#ff9d5c"/>',
      key: '<circle cx="43" cy="70" r="5" fill="none" stroke="#f4c95d" stroke-width="3"/><rect x="47" y="72" width="12" height="4" fill="#f4c95d"/>',
      feather: '<path d="M48 62 Q60 72 48 86 Q38 72 48 62" fill="#e8e3d5"/>',
    }[recipe.emblem] || "";
    return (
      '<svg class="avatar" viewBox="0 0 96 96" role="img" aria-label="Generated avatar">' +
      '<rect width="96" height="96" fill="' + bg + '"/>' +
      '<circle cx="48" cy="40" r="17" fill="#e8c39e"/>' +
      '<g fill="' + recipe.palette + '">' + hair + "/></g>" +
      '<path d="M24 96 Q28 62 48 62 Q68 62 72 96 Z" fill="' + recipe.palette + '"/>' +
      emblem +
      "</svg>"
    );
  }

  function renderAvatar() {
    var recipe = R.generateAvatar(pack, state.avatarSeed);
    $("avatar-preview").innerHTML = avatarSvg(recipe);
    $("avatar-recipe").textContent =
      recipe.outfit + " · " + recipe.hair + " hair · " + recipe.emblem + " emblem · " + recipe.background;
  }

  function fillSelect(id, items) {
    $(id).innerHTML = items
      .map(function (item) { return '<option value="' + item.id + '">' + esc(item.label) + " — " + esc(item.blurb) + "</option>"; })
      .join("");
  }

  function renderRooms() {
    $("rooms").innerHTML = pack.rooms
      .map(function (room) {
        var pressed = state.scene && state.scene.roomId === room.id;
        return '<button type="button" data-room="' + room.id + '" aria-pressed="' + pressed + '">' + esc(room.label) + "</button>";
      })
      .join("");
    Array.prototype.forEach.call($("rooms").querySelectorAll("button"), function (btn) {
      btn.addEventListener("click", function () { enterRoom(btn.getAttribute("data-room")); });
    });
  }

  function renderTurns() {
    $("turns").innerHTML = state.scene.turns
      .map(function (turn) {
        if (turn.kind === "system-check") {
          var ok = R.verifySystemLine(state.scene, turn);
          return '<div class="turn system">⚙ ' + esc(turn.text) + (ok ? " ✓ signed" : " ✗ INVALID") + "</div>";
        }
        return (
          '<div class="turn' + (turn.whisper ? " whisper" : "") + '"><span class="who">' +
          esc(turn.actorName) + (turn.whisper ? " whispers" : "") + ":</span> " + esc(turn.text) + "</div>"
        );
      })
      .join("");
  }

  function renderLedger() {
    $("ledger").innerHTML = state.ledger.entries
      .map(function (e) { return "<li>v" + e.version + " · " + esc(e.text) + ' <span class="muted">(' + esc(e.provenance) + ")</span></li>"; })
      .join("");
  }

  function renderCharacter() {
    var c = state.character;
    $("char-title").textContent = c.name + " · " + c.raceId + " · " + c.factionId;
    $("char-stats").textContent =
      pack.stats.map(function (s) { return s + " " + c.stats[s]; }).join(" · ") +
      " · embers " + c.embers + (c.items.length ? " · items: " + c.items.join(", ") : "");
  }

  function enterRoom(roomId) {
    state.scene = R.openScene(pack, roomId, state.character);
    var room = pack.rooms.find(function (r) { return r.id === roomId; });
    $("room-blurb").textContent = room.label + " — " + room.blurb;
    R.postTurn(state.scene, state.character, "arrives, lantern raised, looking for who needs guiding.");
    renderRooms();
    renderTurns();
  }

  function renderQuest() {
    var q = state.quest;
    $("quest-box").innerHTML = q
      ? "<p><strong>" + esc(q.title) + "</strong> (" + esc(q.kind) + ", " + esc(q.status) + ")</p><p>" +
        esc(q.hook) + '</p><p class="muted">Proposed by ' + esc(q.proposedBy) +
        " reading ledger v" + q.readLedgerVersion + " · reward " + q.reward.embers +
        " embers + " + esc(q.reward.item) + "</p>"
      : '<p class="muted">No proposal yet.</p>';
    $("approve").disabled = !(q && q.status === "proposed");
    $("accept").disabled = !(q && q.status === "approved");
    $("resolve").disabled = !(q && q.status === "accepted");
  }

  function renderAccount() {
    if (state.account) {
      $("account-name").value = state.account.displayName;
      $("account-language").value = state.account.language || "en";
      $("account-status").textContent = "✓ Account saved on this device: " + state.account.displayName;
    } else if (shared) {
      $("account-name").value = shared.nickname || "";
      $("account-language").value = shared.language || "en";
      $("shared-profile-note").textContent =
        "Shared Avra user found (" + (shared.avatar || "") + " " + shared.nickname + "). Save it as your Realms account, or change the name. Player characters stay in their own list.";
    }
    renderCharacterList();
  }
  function renderCharacterList() {
    var characters = state.account ? Store.listCharacters(storage, state.account.id) : [];
    $("character-list").innerHTML = characters.length
      ? characters.map(function (c) {
          return '<button type="button" class="secondary" data-character="' + esc(c.id) + '">Play ' + esc(c.name) +
            " · " + esc(c.raceId) + " · " + c.embers + " embers</button>";
        }).join("")
      : '<p class="muted">No characters yet. Create your first player below.</p>';
    Array.prototype.forEach.call($("character-list").querySelectorAll("[data-character]"), function (btn) {
      btn.addEventListener("click", function () {
        var found = characters.find(function (c) { return c.id === btn.getAttribute("data-character"); });
        if (found) enterAs(found);
      });
    });
  }
  function saveAccountFromForm() {
    state.account = Store.saveAccount(storage, {
      displayName: $("account-name").value,
      language: $("account-language").value,
      avatar: shared ? shared.avatar : "",
    });
    renderAccount();
    return state.account;
  }
  function enterAs(character) {
    state.character = character;
    $("gate-error").textContent = "";
    $("account-card").hidden = true;
    $("gate-card").hidden = true;
    $("play-card").hidden = false;
    $("quest-card").hidden = false;
    renderCharacter();
    enterRoom("arrival-pier");
    renderLedger();
    renderQuest();
  }

  fillSelect("race", pack.races);
  fillSelect("faction", pack.factions);
  renderAvatar();
  renderAccount();
  $("save-account").addEventListener("click", function () {
    try { saveAccountFromForm(); } catch (err) { $("account-status").textContent = err.message; }
  });
  $("new-character").addEventListener("click", function () {
    $("gate-card").hidden = false;
    $("name").focus();
  });
  $("switch-character").addEventListener("click", function () {
    if (state.character) Store.updateCharacter(storage, state.character);
    state.character = null; state.scene = null; state.quest = null;
    $("play-card").hidden = true; $("quest-card").hidden = true;
    $("account-card").hidden = false; $("gate-card").hidden = true;
    renderAccount();
  });

  $("reroll").addEventListener("click", function () {
    state.avatarSeed = "seed-" + Math.floor(Math.random() * 100000);
    renderAvatar();
  });

  $("create").addEventListener("click", function () {
    try {
      if ($("invite").value.trim().toUpperCase() !== INVITE_CODE) throw new Error("Invite code not recognised.");
      var account = state.account || saveAccountFromForm();
      var created = R.createCharacter(pack, {
        name: $("name").value,
        raceId: $("race").value,
        factionId: $("faction").value,
        ageConfirmed: $("age").checked,
        inviteAccepted: true,
        avatarSeed: state.avatarSeed,
      });
      state.character = Store.addCharacter(storage, account.id, created);
      R.recordLedger(state.ledger, "arrival", state.character.name + " arrived on the Lantern Shore.", "engine:character");
      enterAs(state.character);
    } catch (err) {
      $("gate-error").textContent = err.message;
    }
  });

  function post(whisper) {
    try {
      R.postTurn(state.scene, state.character, $("turn-text").value, { whisper: whisper });
      $("turn-text").value = "";
      $("play-error").textContent = "";
      renderTurns();
    } catch (err) {
      $("play-error").textContent = err.message;
    }
  }
  $("post").addEventListener("click", function () { post(false); });
  $("whisper").addEventListener("click", function () { post(true); });
  $("check").addEventListener("click", function () {
    R.resolveCheck(state.scene, state.character, "empathy", 12, Date.now());
    renderTurns();
  });

  $("propose").addEventListener("click", function () {
    var template = pack.questTemplates[state.questIndex % pack.questTemplates.length];
    state.questIndex += 1;
    state.quest = R.proposeQuest(pack, template.id, state.ledger.version);
    renderQuest();
  });
  $("approve").addEventListener("click", function () {
    R.transitionQuest(state.quest, "approved", "human");
    R.recordLedger(state.ledger, "quest", "Human approved \"" + state.quest.title + "\".", "human:approval");
    renderQuest(); renderLedger();
  });
  $("accept").addEventListener("click", function () {
    R.transitionQuest(state.quest, "accepted", "player");
    renderQuest();
  });
  $("resolve").addEventListener("click", function () {
    R.transitionQuest(state.quest, "resolved", "player");
    R.grantQuestReward(state.quest, state.character, state.ledger);
    Store.updateCharacter(storage, state.character);
    renderQuest(); renderLedger(); renderCharacter();
  });

  // Proof/demo mode (?demo=1): fills the gate and plays one short scene so a
  // phone screenshot shows the real flow. Still local, still invite-gated data.
  if (/[?&]demo=1/.test(window.location.search)) {
    $("account-name").value = "Demo player";
    saveAccountFromForm();
    $("invite").value = INVITE_CODE;
    $("age").checked = true;
    $("name").value = "Maren";
    $("create").click();
    $("turn-text").value = "Maren kneels by the dark lantern and shields its wick from the tide wind.";
    $("post").click();
    R.resolveCheck(state.scene, state.character, "empathy", 12, "demo-seed");
    renderTurns();
    $("propose").click();
  }
})();
