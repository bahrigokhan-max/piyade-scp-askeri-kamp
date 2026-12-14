const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const CONFIG = require('./config');

class DataStore {
  constructor(dataDir = CONFIG.dataDir) {
    this.dataDir = dataDir;
    this.files = {
      users: path.join(this.dataDir, 'users.json'),
      applications: path.join(this.dataDir, 'applications.json'),
      roleLogs: path.join(this.dataDir, 'role_logs.json'),
    };
    this._ensureFiles();
    this.users = this._readJson(this.files.users, {});
    this.applications = this._readJson(this.files.applications, {});
    this.roleLogs = this._readJson(this.files.roleLogs, []);
  }

  _ensureFiles() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    if (!fs.existsSync(this.files.users)) this._writeAtomic(this.files.users, {});
    if (!fs.existsSync(this.files.applications)) this._writeAtomic(this.files.applications, {});
    if (!fs.existsSync(this.files.roleLogs)) this._writeAtomic(this.files.roleLogs, []);
  }

  _readJson(filePath, fallback) {
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw);
    } catch (err) {
      console.error(`[DataStore] Okuma hatası (${filePath}):`, err.message);
      return fallback;
    }
  }

  _writeAtomic(filePath, data) {
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  }

  saveUsers() {
    this._writeAtomic(this.files.users, this.users);
  }

  saveApplications() {
    this._writeAtomic(this.files.applications, this.applications);
  }

  saveRoleLogs() {
    this._writeAtomic(this.files.roleLogs, this.roleLogs);
  }

  // --- Kullanıcı & Roblox Kayıt İşlemleri ---

  getUser(discordId) {
    return this.users[discordId] || null;
  }

  findUserByRobloxId(robloxId) {
    const target = String(robloxId);
    return Object.values(this.users).find(u => String(u.robloxId) === target) || null;
  }

  upsertUser(discordId, data) {
    const existing = this.users[discordId] || {
      discordId,
      roles: [],
      createdAt: new Date().toISOString(),
    };
    this.users[discordId] = {
      ...existing,
      ...data,
      discordId,
      updatedAt: new Date().toISOString(),
    };
    this.saveUsers();
    return this.users[discordId];
  }

  // --- Verilen / Alınan Rolleri Kalıcı Kaydetme ---

  recordRoleChange({ discordId, addedRoleIds = [], removedRoleIds = [], source, staffId = null, note = '' }) {
    const user = this.upsertUser(discordId, {});
    const currentSet = new Set(user.roles || []);
    for (const r of addedRoleIds) currentSet.add(r);
    for (const r of removedRoleIds) currentSet.delete(r);
    user.roles = [...currentSet];
    user.updatedAt = new Date().toISOString();
    this.saveUsers();

    const entry = {
      id: crypto.randomBytes(6).toString('hex'),
      timestamp: new Date().toISOString(),
      discordId,
      addedRoleIds,
      removedRoleIds,
      source,
      staffId,
      note,
    };
    this.roleLogs.push(entry);
    this.saveRoleLogs();
    return entry;
  }

  getUserRoleHistory(discordId) {
    return this.roleLogs.filter(e => e.discordId === discordId);
  }

  // --- Başvuru Yönetimi ---

  createApplication(data) {
    const id = crypto.randomBytes(6).toString('hex');
    const app = {
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...data,
    };
    this.applications[id] = app;
    this.saveApplications();
    return app;
  }

  getApplication(id) {
    return this.applications[id] || null;
  }

  updateApplication(id, patch) {
    const app = this.applications[id];
    if (!app) return null;
    Object.assign(app, patch, { updatedAt: new Date().toISOString() });
    this.saveApplications();
    return app;
  }

  findActiveApplication(userId, type) {
    const activeStatuses = new Set([
      'filling_stage1',
      'stage1_pending',
      'filling_part1',
      'filling_part2',
      'pending_review',
    ]);
    return Object.values(this.applications).find(
      a => a.userId === userId && a.type === type && activeStatuses.has(a.status)
    ) || null;
  }
}

const store = new DataStore();
module.exports = { DataStore, store };
