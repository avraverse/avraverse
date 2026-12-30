/* Avra Realms local prototype storage.
   Three separate things, three separate places:
   - shared Avra user profile (Home hub): cookie/localStorage "avraverse.profile"
   - Realms account (the person playing): "avra-realms.account.v1"
   - player characters (one account, many players): "avra-realms.characters.v1"
   Local only for now; a real account service replaces this file later. */
(function (global) {
  "use strict";
  var ACCOUNT_KEY = "avra-realms.account.v1";
  var CHARACTERS_KEY = "avra-realms.characters.v1";
  var SHARED_PROFILE_KEY = "avraverse.profile";

  function readJson(storage, key) {
    try {
      var raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  function writeJson(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function sharedProfile(storage, cookieHeader) {
    var profile = readJson(storage, SHARED_PROFILE_KEY);
    if (!profile && cookieHeader) {
      var match = String(cookieHeader).match(/(?:^|; )avraverse\.profile=([^;]*)/);
      if (match) {
        try { profile = JSON.parse(decodeURIComponent(match[1])); } catch (e) { profile = null; }
      }
    }
    return profile && profile.saved === true ? profile : null;
  }

  function loadAccount(storage) {
    var account = readJson(storage, ACCOUNT_KEY);
    return account && account.id && account.displayName ? account : null;
  }
  function saveAccount(storage, input) {
    var displayName = String((input && input.displayName) || "").trim();
    if (displayName.length < 2 || displayName.length > 40) throw new Error("Account name must be 2-40 characters");
    var existing = loadAccount(storage);
    var account = {
      id: existing ? existing.id : "acct_" + Date.now().toString(36),
      displayName: displayName,
      language: String((input && input.language) || "en"),
      avatar: String((input && input.avatar) || ""),
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
    };
    if (!writeJson(storage, ACCOUNT_KEY, account)) throw new Error("Could not save account on this device");
    return account;
  }

  function listCharacters(storage, accountId) {
    var all = readJson(storage, CHARACTERS_KEY);
    if (!Array.isArray(all)) return [];
    return accountId ? all.filter(function (c) { return c && c.accountId === accountId; }) : all;
  }
  function addCharacter(storage, accountId, character) {
    if (!accountId) throw new Error("Save your Realms account first");
    var all = listCharacters(storage);
    var stored = Object.assign({}, character, { accountId: accountId });
    var index = all.findIndex(function (c) { return c.id === stored.id && c.accountId === accountId; });
    if (index >= 0) all[index] = stored; else all.push(stored);
    if (!writeJson(storage, CHARACTERS_KEY, all)) throw new Error("Could not save character on this device");
    return stored;
  }
  function updateCharacter(storage, character) {
    if (!character || !character.accountId) return character;
    return addCharacter(storage, character.accountId, character);
  }

  global.AvraRealmsStore = {
    ACCOUNT_KEY: ACCOUNT_KEY,
    CHARACTERS_KEY: CHARACTERS_KEY,
    SHARED_PROFILE_KEY: SHARED_PROFILE_KEY,
    sharedProfile: sharedProfile,
    loadAccount: loadAccount,
    saveAccount: saveAccount,
    listCharacters: listCharacters,
    addCharacter: addCharacter,
    updateCharacter: updateCharacter,
  };
})(typeof window !== "undefined" ? window : globalThis);
