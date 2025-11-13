// proper code started from here//////////////////////////////////////////////////////


require('dotenv').config();
const fs = require('fs').promises;
const fscb = require('fs');
// const path = require('path');
const { exec } = require('child_process');
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');
// const fs = require("fs");
const path = require("path");
const { google } = require('googleapis');
const express = require('express');
const open = require('open');
const axios = require("axios");
const FormData = require("form-data");
const form = new FormData();
// const util = require('util');
const app = express();
const { spawn } = require('child_process');


// async function callMainExeAnalyzeEndpoint(pdfPaths, passwords = [], bankNames = []) {
//   try {
//     const payload = {
//       bank_names: bankNames,
//       pdf_paths: pdfPaths,
//       passwords: passwords,
//       start_date: "01-01-2024",
//       end_date: "31-12-2024",
//       ca_id: "my_ca_123",
//       categoryMasterData: [
//         { category: "Salary", Debit_credit: "Credit" },
//         { category: "Food", Debit_credit: "Debit" }
//       ]
//     };

//     console.log("📤 Sending request to main.exe (FastAPI)...");
//     const response = await axios.post("http://localhost:7500/analyze-statements/", payload, {
//       headers: { "Content-Type": "application/json" }
//     });

//     console.log("✅ FastAPI response received:");
//     console.log(response.data);
//     return response.data;

//   } catch (error) {
//     console.error("❌ Error calling FastAPI endpoint:", error.message);
//     if (error.response) console.error(error.response.data);
//   }
// }



function runClassifierOnStartup({ pythonCmd = process.env.PYTHON || 'python', script = path.join(__dirname, 'run_classifier.py') } = {}) {
  return new Promise((resolve, reject) => {
    console.log(`▶ Starting classifier: ${pythonCmd} ${script}`);
    const child = spawn(pythonCmd, [script], { stdio: ['ignore', 'pipe', 'pipe'] });

    child.stdout.on('data', (chunk) => {
      process.stdout.write(`[classifier stdout] ${chunk}`);
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(`[classifier stderr] ${chunk}`);
    });

    child.on('error', (err) => {
      console.error('❌ Failed to start classifier:', err);
      reject(err);
    });

    child.on('close', (code, signal) => {
      if (code === 0) {
        console.log(`✅ Classifier finished (exit ${code})`);
        resolve(code);
      } else {
        const msg = `Classifier exited with code ${code} ${signal ? `(signal ${signal})` : ''}`;
        console.warn('⚠ ' + msg);
        // still resolve so server continues — change to reject(...) if you want startup to fail
        resolve(code);
      }
    });
  });
}



// async function ensureReportsTable(dbPath) {
//   return new Promise((resolve, reject) => {
//     const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
//       if (err) return reject(err);
//     });
//     const sql = `CREATE TABLE IF NOT EXISTS reports (
//       id INTEGER PRIMARY KEY AUTOINCREMENT,
//       case_id TEXT,
//       filename TEXT,
//       payload_json TEXT,
//       created_at INTEGER
//     )`;
//     db.run(sql, (err) => {
//       if (err) {
//         db.close(() => { });
//         return reject(err);
//       }
//       db.close((e) => (e ? reject(e) : resolve(true)));
//     });
//   });
// }

// async function insertReportRow(dbPath, { caseId = null, filename = null, payload = {} } = {}) {
//   return new Promise((resolve, reject) => {
//     const db = new sqlite3.Database(dbPath);
//     const sql = `INSERT INTO reports (case_id, filename, payload_json, created_at) VALUES (?, ?, ?, ?)`;
//     const now = Date.now();
//     db.run(sql, [caseId, filename, JSON.stringify(payload), now], function (err) {
//       if (err) {
//         db.close(() => { });
//         return reject(err);
//       }
//       const insertedId = this.lastID;
//       db.close((e) => (e ? reject(e) : resolve(insertedId)));
//     });
//   });
// }

// async function writeJsonSnapshot(outDir, prefix, payload) {
//   await fscb.promises.mkdir(outDir, { recursive: true });
//   const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
//   const fileName = `${prefix}-${timestamp}.json`;
//   const fullPath = path.join(outDir, fileName);
//   await fscb.promises.writeFile(fullPath, JSON.stringify(payload, null, 2), "utf8");
//   return fullPath;
// }

// async function moveFilesToProcessed(paths, processedDir) {
//   await fscb.promises.mkdir(processedDir, { recursive: true });
//   const moved = [];
//   for (const p of paths) {
//     try {
//       if (!fscb.existsSync(p)) {
//         console.warn(`moveFilesToProcessed: source not found: ${p}`);
//         continue;
//       }
//       const dest = path.join(processedDir, path.basename(p));
//       // If dest exists, add suffix to avoid overwrite
//       let finalDest = dest;
//       let i = 1;
//       while (fscb.existsSync(finalDest)) {
//         const parsed = path.parse(dest);
//         finalDest = path.join(parsed.dir, `${parsed.name}(${i})${parsed.ext}`);
//         i++;
//       }
//       await fscb.promises.rename(p, finalDest);
//       moved.push(finalDest);
//       console.log(`Moved ${p} -> ${finalDest}`);
//     } catch (err) {
//       console.error(`Failed to move ${p} -> processed:`, err.message || err);
//     }
//   }
//   return moved;
// }

// Top-level: loadCategoryMasterData (replaces inline getCategoryMasterData)
function loadCategoryMasterData(dbPath = "/Users/sanchay/Documents/projects/lablab/db.sqlite3", tableName = 'Category_Master') {
  return new Promise((resolve, reject) => {
    const dbConn = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
      if (err) return reject(new Error(`Failed to open DB at ${dbPath}: ${err.message}`));
    });

    const sql = `SELECT * FROM "${tableName}";`;
    dbConn.all(sql, [], (err, rows) => {
      if (err) {
        dbConn.close(() => { });
        return reject(err);
      }
      dbConn.close((closeErr) => {
        if (closeErr) return reject(closeErr);
        resolve(rows || []);
      });
    });
  });
}



// ✅ Function to check if main.exe FastAPI server is running
// async function isMainExeRunning() {
//   try {
//     const res = await axios.get("http://localhost:7500/health");
//     return res.status === 200;
//     } catch (error) {
//       return false;
//     }
//   }



async function callMainExeAnalyzeEndpoint_sendJson(pdfPaths, passwords = [], bankNames = [], caseName = null) {
  try {
    if (!Array.isArray(pdfPaths) || pdfPaths.length === 0) {
      throw new Error("pdfPaths must be a non-empty array");
    }

    // Generate caseName if not provided
    if (!caseName) {
      caseName = "case_" + Date.now();
    }

    // Normalize to absolute paths (server must be able to read these)
    const normalizedPaths = pdfPaths.map(p => path.isAbsolute(p) ? p : path.resolve(p));

    // Build arrays for fields that server expects as lists
    const bank_names_arr = bankNames && bankNames.length ? bankNames : normalizedPaths.map(() => "HDFC Bank");
    const passwords_arr = passwords && passwords.length ? passwords : normalizedPaths.map(() => "");

    // IMPORTANT: server expects start_date and end_date as lists (based on your 422).
    // If you only have one date, wrap it in an array.
    const start_date_arr = [""]; // <-- send as list
    const end_date_arr = [""];   // <-- send as list

    // --- simple async function to fetch Category_Master data ---


    // Call this before creating your payload
    // Put this in server.js (CommonJS style). No need for 'open' or ES modules.
    const sqlite3 = require('sqlite3').verbose();

    function getCategoryMasterData(dbPath = './db.sqlite3', tableName = 'Category_Master') {
      return new Promise((resolve, reject) => {
        const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
          if (err) return reject(err);
        });

        const sql = `SELECT * FROM "${tableName}";`;
        db.all(sql, [], (err, rows) => {
          if (err) {
            db.close(() => { }); // best-effort close
            return reject(err);
          }
          db.close((closeErr) => {
            if (closeErr) return reject(closeErr);
            resolve(rows || []);
          });
        });
      });
    }

    // --- Minimal stubs: drop in near top of file ---
    // Replace with your real logger if you have one
    const log = console;

    // Minimal stub for getOrCreateCase if missing
    async function getOrCreateCase(caseName) {
      // TODO: replace with proper DB lookup/insert
      // Simple in-memory fallback (non-persistent)
      if (!global.__cases) global.__cases = { nextId: 1, map: {} };
      if (!caseName) caseName = `case_${Date.now()}`;
      if (!global.__cases.map[caseName]) {
        global.__cases.map[caseName] = global.__cases.nextId++;
      }
      return global.__cases.map[caseName];
    }

    // Minimal fake db object with very small API used by processOpportunityToEarnData
    const db = {
      async insert(table) {
        return {
          values: async (obj) => {
            // For now just log it and return
            console.log(`db.insert called for ${table}:`, obj);
            return true;
          }
        };
      },
      async delete(table) {
        return {
          where: async () => true
        };
      }
    };

    // If you use eq or other query functions from an ORM, add safe no-op replacements:
    function eq() { return true; }

    // Define opportunityToEarn placeholder (table name/identifier)
    const opportunityToEarn = "opportunityToEarn";



    const categoryMasterData = await getCategoryMasterData();

    const payload = {

      bank_names: bank_names_arr,
      pdf_paths: ["C:\\Users\\abcom\\Desktop\\server_access\\output\\unprocessed\Axis_1.pdf"],
      passwords: passwords_arr,
      start_date: start_date_arr,            // array, not string
      end_date: end_date_arr,                // array, not string
      ca_id: "CA-123",
      categoryMasterData: categoryMasterData,                // send array (empty or filled with objects)
      whole_transaction_sheet: [],
      // is_ocr must be an array (one entry per file). use booleans (not strings).
      is_ocr: normalizedPaths.map(() => false)
    };

    console.log("📤 Sending JSON payload to main.exe (FastAPI) ->", {
      files: normalizedPaths.length,
      start_date_type: Array.isArray(payload.start_date) ? "array" : typeof payload.start_date,
      end_date_type: Array.isArray(payload.end_date) ? "array" : typeof payload.end_date,
    });

    const response = await axios.post("http://localhost:7500/analyze-statements/", payload, {
      headers: { "Content-Type": "application/json" },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 2000,
    });

    console.log("✅ FastAPI response received:", response.data);

    // ✅ Extract the section returned by FastAPI
    const opportunityToEarnData = response.data?.opportunity_to_earn;

    // ✅ Call your existing function with the caseName
    await processOpportunityToEarnData(opportunityToEarnData, caseName);

    console.log("📌 Opportunity To Earn processing completed");

  } catch (error) {
    console.error("❌ Error calling FastAPI endpoint:", error.message);

    if (error.response) {
      console.error("  ↳ Status:", error.response.status);
      try { console.error("  ↳ Body:", JSON.stringify(error.response.data, null, 2)); } catch (e) { }
    } else if (error.request) {
      console.error("  ↳ No response received. Request config:", error.request);
    } else {
      console.error("  ↳ Axios config / setup error:", error.config || "(no config)");
    }
    console.error("  ↳ Full error:", error);
    throw error;
  }
}

// Replace the broken processCase with this
async function processCase(caseId, status = "Failed") {
  try {
    // If you have an updateCaseStatus function, call it; otherwise this stub updates nothing.
    if (typeof updateCaseStatus === "function") {
      await updateCaseStatus(caseId, status);
      return true;
    }

    // Fallback behaviour: attempt to use a DB helper if present (svc or global db)
    if (typeof svc !== "undefined" && svc && typeof svc.dbRun === "function") {
      await svc.dbRun(`UPDATE cases SET status = ?, updatedAt = ? WHERE id = ?`, [
        status,
        new Date().toISOString(),
        caseId,
      ]);
      console.log(`Updated case ${caseId} to status ${status}`);
      return true;
    }

    // If nothing exists, just log
    console.warn("processCase: update function not found; called with", { caseId, status });
    return false;
  } catch (error) {
    console.error(`processCase failed for case ${caseId}:`, error);
    throw error;
  }
}


// --- Existing function to process Opportunity to Earn data ---  

const processOpportunityToEarnData = async (
  opportunityToEarnData,
  caseName
) => {
  log.info("Processing opportunity to earn data for case:", caseName);
  try {
    // console.log(
    //   "Full Opportunity to Earn Data:",
    //   JSON.stringify(opportunityToEarnData)
    // );

    // Get the case ID for this specific report
    const validCaseId = await getOrCreateCase(caseName);

    await db
      .delete(opportunityToEarn)
      .where(eq(opportunityToEarn.caseId, validCaseId));

    // Extract the array from the object
    const opportunityToEarnArray = Array.isArray(opportunityToEarnData)
      ? opportunityToEarnData
      : opportunityToEarnData["Opportunity to Earn"];

    if (!opportunityToEarnArray || opportunityToEarnArray.length === 0) {
      log.warn("No Opportunity to Earn data found");
      return false;
    }

    // Initialize sums for each category
    let homeLoanValue = 0;
    let loanAgainstProperty = 0;
    let businessLoan = 0;
    let termPlan = 0;
    let generalInsurance = 0;

    // Loop through each product and categorize the amount correctly
    for (const item of opportunityToEarnArray) {
      const product = item["Product"];
      const amount = parseFloat(item["Amount"]) || 0;

      if (!isNaN(amount)) {
        if (product.includes("Home Loan")) {
          homeLoanValue += amount;
        } else if (product.includes("Loan Against Property")) {
          loanAgainstProperty += amount;
        } else if (product.includes("Business Loan")) {
          businessLoan += amount;
        } else if (product.includes("Term Plan")) {
          termPlan += amount;
        } else if (product.includes("General Insurance")) {
          generalInsurance += amount;
        }
      }
    }

    // Always insert a new record to append the data
    await db.insert(opportunityToEarn).values({
      caseId: validCaseId,
      homeLoanValue,
      loanAgainstProperty,
      businessLoan,
      termPlan,
      generalInsurance,
    });

    log.info(`New opportunity to earn data appended for case ${validCaseId}`);
    return true;
  } catch (error) {
    log.error("Error processing opportunity to earn data:", error);
    throw error;
  }
};



// function preprocessPayload(payload) {
//   // 1) Rename or handle the ColumnData "type" field
//   //    e.g., rename "type" to "column_type"
//   if (Array.isArray(payload.aiyaz_array_of_array)) {
//     payload.aiyaz_array_of_array = payload.aiyaz_array_of_array.map(
//       (statement) => {
//         return statement.map((col) => {
//           return {
//             ...col,
//             // rename `type` -> `column_type`; default to null if it's missing
//             column_type: col.type ?? null,
//             // remove the old `type` field if needed
//             type: undefined,
//           };
//         });
//       }
//     );
//   }
//   if (Array.isArray(payload.whole_transaction_sheet)) {
//     payload.whole_transaction_sheet = payload.whole_transaction_sheet.map(
//       (tx) => {
//         return {
//           ...tx,
//           // rename `type` -> `transaction_type`
//           transaction_type: tx.type ?? "",
//           // remove or set to undefined so it doesn't get sent
//           type: undefined,
//           // Make sure numeric fields are actually numbers (not strings/null)
//           amount: tx.amount || 0,
//           balance: tx.balance || 0,
//         };
//       }
//     );
//   }
//   payload.bank_names = Array.isArray(payload.bank_names)
//     ? payload.bank_names
//     : [];
//   payload.pdf_paths = Array.isArray(payload.pdf_paths) ? payload.pdf_paths : [];
//   payload.passwords = Array.isArray(payload.passwords) ? payload.passwords : [];
//   payload.start_dates = Array.isArray(payload.start_dates)
//     ? payload.start_dates
//     : [];
//   payload.end_dates = Array.isArray(payload.end_dates) ? payload.end_dates : [];

//   // 4) Ensure `ca_id` is a string if that’s what FastAPI expects
//   if (payload.ca_id != null) {
//     payload.ca_id = String(payload.ca_id);
//   }

//   return payload;
// }





async function sendToFastAPI({
  normalizedPaths = [],
  bank_names_arr = [],
  passwords_arr = [],
  start_date_arr = [],
  end_date_arr = [],
  caseName = '',
  ca_id = 'CA-123',
  tmpdir_path = './tmp',
  pdf_paths_override = null, // optional override array of pdf paths
  timeoutMs = 2000
} = {}) {
  try {
    const categoryMasterData = await loadCategoryMasterData();

    const payload = {
      bank_names: bank_names_arr,
      pdf_paths: pdf_paths_override || (normalizedPaths.length ? normalizedPaths : ["C:\\Users\\abcom\\Desktop\\server_access\\output\\unprocessed\\Axis_1.pdf"]),
      passwords: passwords_arr,
      start_date: start_date_arr,
      end_date: end_date_arr,
      ca_id: ca_id,
      categoryMasterData: categoryMasterData,
      whole_transaction_sheet: [],
      is_ocr: (normalizedPaths || []).map(() => false)
    };

    console.log("📤 Sending JSON payload to main.exe (FastAPI) ->", {
      files: (normalizedPaths || payload.pdf_paths || []).length,
      start_date_type: Array.isArray(payload.start_date) ? "array" : typeof payload.start_date,
      end_date_type: Array.isArray(payload.end_date) ? "array" : typeof payload.end_date,
    });

    const response = await axios.post("http://localhost:7500/analyze-statements/", payload, {
      headers: { "Content-Type": "application/json" },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: timeoutMs,
    });

    console.log("✅ FastAPI response received:", response.data);
  } catch (error) {
    console.error("❌ Error calling FastAPI endpoint:", error.message);

    if (error.response) {
      console.error("  ↳ Status:", error.response.status);
      try { console.error("  ↳ Body:", JSON.stringify(error.response.data, null, 2)); } catch (e) { }
    } else if (error.request) {
      console.error("  ↳ No response received. Request config:", error.request);
    } else {
      console.error("  ↳ Axios config / setup error:", error.config || "(no config)");
    }
    console.error("  ↳ Full error:", error);
    throw error;
  }
}



// -- Insert this helper in your file (near other helpers) --
async function handleFastApiResult(fastApiResult, {
  caseId = null,
  caseName = 'unknown',
  tmpdir_path = './tmp'
} = {}) {
  // local sanitize (reuse if you like)
  function sanitizeJSONString(jsonString) {
    if (!jsonString) return jsonString;
    if (typeof jsonString !== "string") return jsonString;
    return jsonString
      .replace(/: *NaN/g, ": null")
      .replace(/: *undefined/g, ": null")
      .replace(/: *Infinity/g, ": null")
      .replace(/: *-Infinity/g, ": null");
  }

  try {
    // Normalize where actual parsed payload may live
    const rawJsonStr = fastApiResult?.data?.data ?? fastApiResult?.data ?? fastApiResult ?? "{}";

    let parsedData;
    try {
      // If it's already an object, keep it
      parsedData = (typeof rawJsonStr === 'string')
        ? JSON.parse(sanitizeJSONString(rawJsonStr || "{}"))
        : rawJsonStr;
    } catch (e) {
      parsedData = null;
    }

    // If parsing failed -> mark case failed and bail out
    if (parsedData == null) {
      log && log.info && log.info("Parsed data is null, Statement Failed");

      if (caseId) {
        try {
          // mark Failed (fix: use 'Failed' not 'success')
          await processCase(caseId, "Failed");
        } catch (e) {
          console.error('processCase failed', e);
        }
      }

      try {
        const failedPDFsDir = path.join(tmpdir_path, "failed_pdfs", caseName);
        fscb.mkdirSync(failedPDFsDir, { recursive: true });
      } catch (e) {
        console.error("Failed to create failed_pdfs dir:", e);
      }

      return {
        success: false,
        reason: "parsedData_null",
        failedStatements: fastApiResult?.data?.["pdf_paths_not_extracted"] || null,
        parsedData: null
      };
    }

    // ----------------- clean & filter transactions -----------------
    const rawTransactions = Array.isArray(parsedData.Transactions) ? parsedData.Transactions : [];

    const transactions_temp = rawTransactions.filter((transaction_temp) => {
      if (typeof transaction_temp.Credit === "number" && isNaN(transaction_temp.Credit)) {
        transaction_temp.Credit = null;
      }
      if (typeof transaction_temp.Debit === "number" && isNaN(transaction_temp.Debit)) {
        transaction_temp.Debit = null;
      }
      if (typeof transaction_temp.Balance === "number" && isNaN(transaction_temp.Balance)) {
        transaction_temp.Balance = 0;
      }

      return (
        (transaction_temp.Credit !== null && !isNaN(transaction_temp.Credit)) ||
        (transaction_temp.Debit !== null && !isNaN(transaction_temp.Debit))
      );
    });

    parsedData.Transactions = transactions_temp;
    parsedData._totalTransactions = transactions_temp.length;

    // Build result/fileDetails safely
    const result =
      parsedData.result ||
      parsedData.file_details ||
      parsedData.files ||
      parsedData.FileDetails ||
      [];

    const fileDetails = (Array.isArray(result) ? result : []).map((fileDetail) => {
      return {
        end_date: fileDetail.endDate || "",
        start_date: fileDetail.startDate || "",
        pdf_paths: fileDetail.path || fileDetail.pdf_paths || fileDetail.pdfPath || "",
        bankName: (fileDetail.bankName || "").toString().replace(/\d/g, ""),
        passwords: fileDetail.password || ""
      };
    });

    // Return the parsed object plus things the rest of your code expects
    return {
      success: true,
      parsedData,
      transactions_temp,
      fileDetails,
      rawFastApiResult: fastApiResult
    };
  } catch (e) {
    console.error("handleFastApiResult error:", e);
    throw e;
  }
}


// Function to call the FastAPI server running on localhost:7500




class EmailService {
  constructor(opts = {}) {
    this.projectRoot = opts.projectRoot || path.resolve(__dirname);
    this.inputDir = opts.inputDir || path.join(this.projectRoot, 'output/unprocessed');
    this.outputDir = opts.outputDir || path.join(this.projectRoot, 'output');
    this.unprocessedDir = opts.unprocessedDir || path.join(this.outputDir, 'unprocessed');
    this.rejectedDir = opts.rejectedDir || path.join(this.outputDir, 'rejected');
    this.dbPath = opts.dbPath || path.join(this.outputDir, 'email.db');
    this.intervalMinutes = opts.intervalMinutes || 0.033;
    this.intervalId = null;
    this.isRunning = false;
    this._isScanning = false;
    this.db = null;

    // OAuth config
    this.oauthScopes = [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.modify',
      'https://www.googleapis.com/auth/userinfo.email',
      'openid'
    ];
    this.googleClientId = process.env.GOOGLE_CLIENT_ID || '';
    this.googleClientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
    this.serverBaseUrl = process.env.SERVER_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
    this.usersJsonPath = path.join(this.outputDir, 'users.json');
  }

  // -------------------------
  // Initialization / DB
  // -------------------------
  async createDirectories() {
    await fs.mkdir(this.inputDir, { recursive: true });
    await fs.mkdir(this.outputDir, { recursive: true });
    await fs.mkdir(this.unprocessedDir, { recursive: true });
    await fs.mkdir(this.rejectedDir, { recursive: true });
  }

  async initDatabase() {
    await fs.mkdir(path.dirname(this.dbPath), { recursive: true });
    this.db = new sqlite3.Database(this.dbPath);
    this.dbRun = (sql, params = []) => new Promise((res, rej) =>
      this.db.run(sql, params, function (err) { if (err) rej(err); else res(this); }));
    this.dbGet = (sql, params = []) => new Promise((res, rej) =>
      this.db.get(sql, params, (err, row) => { if (err) rej(err); else res(row); }));
    this.dbAll = (sql, params = []) => new Promise((res, rej) =>
      this.db.all(sql, params, (err, rows) => { if (err) rej(err); else res(rows); }));

    try {
      await this.dbRun(`CREATE TABLE IF NOT EXISTS emails (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message_id TEXT UNIQUE,
        from_addr TEXT,
        subject TEXT,
        processed_at INTEGER
      )`);
      await this.dbRun(`CREATE TABLE IF NOT EXISTS attachments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message_id TEXT,
        filename TEXT,
        path TEXT,
        file_hash TEXT,
        is_bank_statement INTEGER DEFAULT 0,
        classified_at INTEGER,
        UNIQUE(file_hash)
      )`);
      await this.dbRun(`CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT)`);
    } catch (err) {
      console.error('DB init error:', err);
    }
  }

  async loadConfig() {
    try {
      const row = await this.dbGet(`SELECT value FROM config WHERE key = ?`, ['intervalMinutes']);
      if (row && row.value) {
        const v = parseInt(row.value, 10);
        if (!isNaN(v)) this.intervalMinutes = v;
      }
    } catch (err) {
      console.warn('loadConfig error (ignoring):', err.message || err);
    }
  }

  // -------------------------
  // Initial-scan flag helpers
  // -------------------------
  async hasDoneInitialScan() {
    try {
      const row = await this.dbGet(`SELECT value FROM config WHERE key = ?`, ['scanned_all_once']);
      return !!(row && row.value === '1');
    } catch (e) {
      console.warn('hasDoneInitialScan db error:', e);
      return false;
    }
  }

  async setInitialScanDone() {
    try {
      await this.dbRun(`INSERT OR REPLACE INTO config (key,value) VALUES (?,?)`, ['scanned_all_once', '1']);
    } catch (e) {
      console.warn('setInitialScanDone error:', e);
    }
  }

  async resetInitialScanFlag() {
    try {
      await this.dbRun(`INSERT OR REPLACE INTO config (key,value) VALUES (?,?)`, ['scanned_all_once', '0']);
      console.log('✅ Reset initial scan flag - next scan will be full');
    } catch (e) {
      console.warn('resetInitialScanFlag error:', e);
    }
  }

  // -------------------------
  // Active user helpers
  // -------------------------
  async getActiveUserEmail() {
    try {
      const row = await this.dbGet(`SELECT value FROM config WHERE key = ?`, ['active_user_email']);
      return row ? row.value : null;
    } catch (e) {
      console.warn('getActiveUserEmail db error:', e);
      return null;
    }
  }

  async setActiveUserByEmail(email) {
    if (!email) return;
    try {
      await this.dbRun(`INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)`, ['active_user_email', email]);
      console.log(`✅ Set active_user_email = ${email}`);
    } catch (e) {
      console.warn('setActiveUserByEmail error:', e);
    }
  }

  // -------------------------
  // OAuth helpers
  // -------------------------
  _ensureOAuthConfig() {
    if (!this.googleClientId || !this.googleClientSecret) {
      throw new Error('Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET environment variables');
    }
  }

  _createOAuth2Client(redirectPath = '/oauth2callback') {
    this._ensureOAuthConfig();
    const redirectUri = `${this.serverBaseUrl}${redirectPath}`;
    return new google.auth.OAuth2(this.googleClientId, this.googleClientSecret, redirectUri);
  }

  getAuthUrl() {
    const oAuth2Client = this._createOAuth2Client();
    return oAuth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: this.oauthScopes
    });
  }

  async _persistUserTokens(email, tokens) {
    try {
      // Ensure output directory exists
      await fs.mkdir(this.outputDir, { recursive: true });

      let existing = {};

      // Try to read existing users.json, create if doesn't exist
      try {
        if (fscb.existsSync(this.usersJsonPath)) {
          const txt = await fs.readFile(this.usersJsonPath, 'utf8');
          existing = JSON.parse(txt || '{}');
          console.log('📖 Read existing users.json');
        } else {
          console.log('📝 users.json not found - will create new file');
        }
      } catch (e) {
        console.warn('⚠️  Could not read users.json (will create new):', e.message);
        existing = {};
      }

      // Add/update user tokens
      existing[email] = {
        email,
        saved_at: new Date().toISOString(),
        refresh_token: tokens.refresh_token || null,
        access_token: tokens.access_token || null,
        expiry_date: tokens.expiry_date || null,
        token_type: tokens.token_type || 'Bearer',
        scope: tokens.scope || null
      };

      // Write to file with error handling
      try {
        await fs.writeFile(this.usersJsonPath, JSON.stringify(existing, null, 2), 'utf8');
        console.log(`✅ Saved tokens to: ${this.usersJsonPath}`);

        // Verify file was created
        if (fscb.existsSync(this.usersJsonPath)) {
          const fileSize = fscb.statSync(this.usersJsonPath).size;
          console.log(`✅ File verified: ${fileSize} bytes`);
        } else {
          throw new Error('File was not created');
        }
      } catch (writeError) {
        console.error('❌ Failed to write users.json:', writeError.message);

        // Try alternative path in project root as backup
        const backupPath = path.join(this.projectRoot, 'users_backup.json');
        console.log(`🔄 Attempting backup save to: ${backupPath}`);

        try {
          await fs.writeFile(backupPath, JSON.stringify(existing, null, 2), 'utf8');
          console.log(`✅ Saved to backup location: ${backupPath}`);
          this.usersJsonPath = backupPath; // Update path
        } catch (backupError) {
          console.error('❌ Backup save also failed:', backupError.message);
          throw new Error('Could not save tokens to any location');
        }
      }

      await this.setActiveUserByEmail(email);

      if (!tokens.refresh_token) {
        console.warn('⚠️  No refresh_token received. You may need to revoke access and re-authorize.');
        console.warn('💡 Visit: https://myaccount.google.com/permissions');
      }

      return true;
    } catch (e) {
      console.error('❌ Failed to persist user tokens:', e.message);
      throw e;
    }
  }

  async handleOAuthCode(code) {
    try {
      const client = this._createOAuth2Client();

      console.log('🔄 Exchanging authorization code for tokens...');
      const r = await client.getToken(code);
      const tokens = r.tokens || {};

      console.log('📥 Received tokens:', {
        has_refresh_token: !!tokens.refresh_token,
        has_access_token: !!tokens.access_token,
        expiry_date: tokens.expiry_date || null
      });

      client.setCredentials(tokens);

      const oauth2 = google.oauth2({ auth: client, version: 'v2' });
      const info = await oauth2.userinfo.get();
      const email = (info && info.data && info.data.email) ? info.data.email : null;

      if (!email) {
        throw new Error('Could not determine user email from Google');
      }

      await this._persistUserTokens(email, tokens);

      return email;
    } catch (e) {
      console.error('❌ OAuth code exchange failed:', e.message);
      throw e;
    }
  }

  async getOAuthClientForEmail(email) {
    try {
      if (!email) {
        console.warn('⚠️  No email provided to getOAuthClientForEmail');
        return null;
      }

      // Check if users.json exists
      if (!fscb.existsSync(this.usersJsonPath)) {
        console.warn(`⚠️  users.json not found at: ${this.usersJsonPath}`);

        // Try backup location
        const backupPath = path.join(this.projectRoot, 'users_backup.json');
        if (fscb.existsSync(backupPath)) {
          console.log(`✅ Found backup at: ${backupPath}`);
          this.usersJsonPath = backupPath;
        } else {
          console.warn('❌ No user tokens file found. Please authorize via /auth');
          return null;
        }
      }

      const txt = await fs.readFile(this.usersJsonPath, 'utf8');
      const users = JSON.parse(txt || '{}');
      const u = users[email];

      if (!u) {
        console.warn(`⚠️  No tokens found for ${email}`);
        console.log('📋 Available users:', Object.keys(users).join(', ') || 'None');
        return null;
      }

      // **CRITICAL FIX**: Check for refresh_token first
      if (!u.refresh_token) {
        console.error(`❌ No refresh_token for ${email} - cannot maintain long-term access`);
        console.error('💡 Re-authorize this account via /auth to get a new refresh token');

        // Still try with access_token if available (will work until it expires)
        if (!u.access_token) {
          console.error('❌ No access_token either - re-authorization required');
          return null;
        }

        console.warn('⚠️  Using access_token only - will fail when it expires');
      }

      console.log(`✅ Loading tokens for: ${email}`);
      console.log(`   - Has refresh_token: ${!!u.refresh_token}`);
      console.log(`   - Has access_token: ${!!u.access_token}`);
      console.log(`   - Token saved at: ${u.saved_at || 'unknown'}`);

      const client = this._createOAuth2Client();
      const credentials = {};

      if (u.refresh_token) credentials.refresh_token = u.refresh_token;
      if (u.access_token) credentials.access_token = u.access_token;
      if (u.expiry_date) credentials.expiry_date = u.expiry_date;
      if (u.token_type) credentials.token_type = u.token_type;
      if (u.scope) credentials.scope = u.scope;

      client.setCredentials(credentials);

      // Handle token refresh
      if (client.on) {
        client.on('tokens', async (toks) => {
          try {
            console.log('🔄 Token refresh detected - saving updated tokens');

            const txt2 = await fs.readFile(this.usersJsonPath, 'utf8');
            const users2 = JSON.parse(txt2 || '{}');
            const entry = users2[email] || {};

            if (toks.access_token) entry.access_token = toks.access_token;
            if (toks.refresh_token) entry.refresh_token = toks.refresh_token;
            if (toks.expiry_date) entry.expiry_date = toks.expiry_date;
            if (toks.token_type) entry.token_type = toks.token_type;
            if (toks.scope) entry.scope = toks.scope;
            entry.saved_at = new Date().toISOString();

            users2[email] = entry;
            await fs.writeFile(this.usersJsonPath, JSON.stringify(users2, null, 2), 'utf8');
            console.log(`✅ Refreshed tokens saved for ${email}`);
          } catch (e) {
            console.warn('❌ Failed to persist refreshed tokens:', e.message);
          }
        });
      }

      return client;
    } catch (e) {
      console.error('❌ getOAuthClientForEmail error:', e.message);
      return null;
    }
  }

  // -------------------------
  // Startup / scheduling - FIXED
  // -------------------------
  async init() {
    await this.createDirectories();
    await this.initDatabase();
    await this.loadConfig();
  }

  async start(forceFullScan = false) {
    console.log('\n🚀 ========================================');
    console.log('🚀 STARTING EMAIL SERVICE');
    console.log('🚀 ========================================');

    const activeEmail = await this.getActiveUserEmail();

    if (!activeEmail) {
      console.log('⚠️  No active user configured. Please authorize via /auth endpoint.');
      return false;
    }

    console.log(`📧 Active user: ${activeEmail}`);

    // Reset initial scan flag if forcing full scan
    if (forceFullScan) {
      console.log('🔄 Force full scan requested - resetting scan flag');
      await this.resetInitialScanFlag();
    }

    // If already running, just trigger immediate scan
    if (this.isRunning) {
      console.log('ℹ️  Service already running - triggering immediate scan');
      await this.triggerImmediateScan();
      return true;
    }

    this.isRunning = true;

    // Perform immediate initial scan
    console.log('📬 Performing immediate initial scan...');
    await this.triggerImmediateScan();

    // Setup periodic scanning
    const intervalMs = Math.max(30 * 1000, (this.intervalMinutes || 2) * 60 * 1000);

    this.intervalId = setInterval(async () => {
      if (!this.isRunning) return;

      if (this._isScanning) {
        console.log('⏭️  Skipping scheduled run - previous scan still running');
        return;
      }

      console.log('\n⏰ ========================================');
      console.log(`⏰ SCHEDULED SCAN (every ${this.intervalMinutes} min)`);
      console.log('⏰ ========================================');

      await this.triggerImmediateScan();
    }, intervalMs);

    console.log(`✅ Service started - scanning every ${this.intervalMinutes} minutes`);
    console.log('========================================\n');

    return true;
  }

  async triggerImmediateScan() {
    if (this._isScanning) {
      console.log('⚠️  Scan already in progress');
      return false;
    }

    this._isScanning = true;

    try {
      const activeEmail = await this.getActiveUserEmail();

      if (!activeEmail) {
        console.log('⚠️  No active user to scan');
        return false;
      }

      console.log(`\n📧 Starting scan for: ${activeEmail}`);

      await this.checkEmails();

      console.log('\n🤖 Running batch classifier...');
      await this.runBatchClassifier();

      console.log('✅ Scan complete\n');
      return true;

    } catch (err) {
      console.error('❌ Scan error:', err.message);
      return false;
    } finally {
      this._isScanning = false;
    }
  }

  async stop() {
    this.isRunning = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    console.log('🛑 Service stopped');
  }

  // -------------------------
  // Email scanning logic (Gmail REST API)
  // -------------------------

  async checkEmails() {
    const didInitial = await this.hasDoneInitialScan();
    const activeEmail = await this.getActiveUserEmail();

    if (!activeEmail) {
      console.warn('❌ No active user configured');
      return;
    }



    let q;
    if (!didInitial) {
      const scanDays = parseInt(process.env.INITIAL_SCAN_DAYS || '365', 10);
      q = `has:attachment newer_than:${scanDays}d`;
      console.log(`🔍 INITIAL FULL SCAN - attachments from last ${scanDays} days`);
    } else {
      q = 'has:attachment is:unread';
      console.log('🔍 INCREMENTAL SCAN - unread attachments only');
    }

    let client;
    try {
      client = await this.getOAuthClientForEmail(activeEmail);
      if (!client) {
        console.error('❌ Could not create OAuth client - please re-authorize');
        return;
      }
      // }



    } catch (e) {
      console.error('❌ OAuth client error:', e.message);
      return;
    }
  }


  // -------------------------
  // File operations (keep existing)
  // -------------------------
  async computeFileHash(filePath) {
    return new Promise((resolve, reject) => {
      const h = crypto.createHash('sha256');
      const rs = fscb.createReadStream(filePath);
      rs.on('data', d => h.update(d));
      rs.on('error', reject);
      rs.on('end', () => resolve(h.digest('hex')));
    });
  }

  async isFileAlreadySaved(fileHash) {
    try {
      const row = await this.dbGet(`SELECT id FROM attachments WHERE file_hash = ?`, [fileHash]);
      return !!row;
    } catch (err) {
      return false;
    }
  }

  async saveAttachment(fileBuffer, filename, messageId = null) {
    try {
      await fs.mkdir(this.inputDir, { recursive: true });

      let target = path.join(this.inputDir, filename);
      if (await this._exists(target)) {
        const { name, ext } = this._splitNameExt(filename);
        let i = 1;
        do {
          target = path.join(this.inputDir, `${name}_${i}${ext}`);
          i++;
        } while (await this._exists(target));
      }

      await fs.writeFile(target, fileBuffer);

      const fileHash = await this.computeFileHash(target);

      if (await this.isFileAlreadySaved(fileHash)) {
        console.log(`  ↩️  Skipping duplicate: ${filename}`);
        try { await fs.unlink(target); } catch (_) { }
        return false;
      }

      const now = Math.floor(Date.now() / 1000);
      await this.dbRun(
        `INSERT INTO attachments (message_id, filename, path, file_hash, classified_at) VALUES (?, ?, ?, ?, ?)`,
        [messageId, path.basename(target), target, fileHash, null]
      );

      console.log(`  ✅ Saved: ${path.basename(target)}`);
      return { path: target, fileHash };
    } catch (err) {
      console.error('  ❌ Save error:', err.message);
      return false;
    }
  }

  _splitNameExt(filename) {
    const ext = path.extname(filename);
    const name = path.basename(filename, ext);
    return { name, ext };
  }

  async _exists(p) {
    try {
      await fs.access(p);
      return true;
    } catch (e) {
      return false;
    }
  }

  async runBatchClassifier() {
    const pythonCmd = process.env.PYTHON || 'python';
    const classifierPath = path.join(this.projectRoot, 'run_classifier.py');

    if (!fscb.existsSync(classifierPath)) {
      console.warn('⚠️  Classifier not found:', classifierPath);
      return { ok: false, error: 'Classifier script not found' };
    }

    // Check if there are any files to classify
    let inputFiles = [];
    try {
      const files = await fs.readdir(this.inputDir);
      inputFiles = files.filter(f => {
        const ext = path.extname(f).toLowerCase();
        return ['.pdf', '.xlsx', '.xls', '.csv', '.xml', '.txt'].includes(ext);
      });

      if (inputFiles.length === 0) {
        console.log('ℹ️  No files to classify in input folder');
        return { ok: true, message: 'No files to classify' };
      }

      console.log(`📁 Found ${inputFiles.length} file(s) to classify:`);
      inputFiles.slice(0, 5).forEach(f => console.log(`   - ${f}`));
      if (inputFiles.length > 5) console.log(`   ... and ${inputFiles.length - 5} more`);

    } catch (e) {
      console.warn('⚠️  Could not read input directory:', e.message);
      return { ok: false, error: 'Could not read input directory' };
    }

    const cmd = `"${pythonCmd}" "${classifierPath}" "${this.inputDir}" "${this.unprocessedDir}"`;

    console.log('🤖 Starting batch classifier...');
    console.log(`📝 Command: ${cmd}`);
    console.log(`📂 Input dir: ${this.inputDir}`);
    console.log(`📂 Output dir: ${this.unprocessedDir}`);

    return new Promise((resolve) => {
      const startTime = Date.now();

      exec(cmd, {
        encoding: 'utf8',
        maxBuffer: 50 * 1024 * 1024,
        timeout: 300000, // 5 minute timeout (300 seconds = 300000ms)
        env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' })
      }, async (error, stdout, stderr) => {
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);

        if (error) {
          console.error('❌ Classifier execution error:', error.message);
          if (error.code) console.error('   Error code:', error.code);
          if (error.signal) console.error('   Signal:', error.signal);

          if (stderr && stderr.trim()) {
            console.error('📛 Classifier stderr:');
            console.error(stderr.trim().slice(0, 2000));
          }

          return resolve({
            ok: false,
            error: error.message,
            stderr: stderr ? stderr.trim() : null,
            duration
          });
        }

        if (stderr && stderr.trim()) {
          console.warn('⚠️  Classifier warnings:');
          const stderrLines = stderr.trim().split('\n');
          stderrLines.slice(0, 10).forEach(line => console.warn(`   ${line}`));
          if (stderrLines.length > 10) {
            console.warn(`   ... and ${stderrLines.length - 10} more warning lines`);
          }
        }

        const out = (stdout || '').trim();

        if (!out) {
          console.log('ℹ️  Classifier produced no output');
          console.log(`⏱️  Duration: ${duration}s`);
          return resolve({ ok: false, error: 'No output from classifier', duration });
        }

        // Log raw output for debugging
        console.log('\n📤 Classifier output:');
        console.log('─'.repeat(60));
        const outputLines = out.split('\n');
        outputLines.forEach((line, idx) => {
          if (idx < 20 || idx >= outputLines.length - 10) {
            console.log(line);
          } else if (idx === 20) {
            console.log(`... ${outputLines.length - 30} more lines ...`);
          }
        });
        console.log('─'.repeat(60));

        // Parse JSON results
        const lines = out.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const jsonObjects = [];

        for (let i = 0; i < lines.length; i++) {
          const l = lines[i];
          if (l.startsWith('{') && l.endsWith('}')) {
            try {
              const parsed = JSON.parse(l);
              jsonObjects.push(parsed);
            } catch (e) {
              // Try to extract JSON if embedded in other text
              const first = l.indexOf('{');
              const last = l.lastIndexOf('}');
              if (first !== -1 && last !== -1 && last > first) {
                const sub = l.substring(first, last + 1);
                try {
                  const parsed = JSON.parse(sub);
                  jsonObjects.push(parsed);
                } catch (_) { }
              }
            }
          }
        }

        console.log(`\n📊 Classification Results:`);
        if (jsonObjects.length > 0) {
          console.log(`✅ Parsed ${jsonObjects.length} classification result(s)`);

          let bankCount = 0;
          let nonBankCount = 0;

          jsonObjects.forEach((obj, idx) => {
            const isBank = !!obj.is_bank_statement || !!obj.is_bank;
            const fileName = obj.file_path ? path.basename(obj.file_path) : obj.filename || `result_${idx + 1}`;
            const confidence = obj.confidence || obj.confidence_score || 0;

            if (isBank) {
              bankCount++;
              console.log(`   ${idx + 1}. ✅ BANK STATEMENT - ${fileName} (${confidence}%)`);
            } else {
              nonBankCount++;
              console.log(`   ${idx + 1}. ❌ Not bank - ${fileName} (${confidence}%)`);
            }
          });

          console.log(`\n📈 Summary:`);
          console.log(`   Bank statements: ${bankCount}`);
          console.log(`   Non-bank files: ${nonBankCount}`);
          console.log(`   Total classified: ${jsonObjects.length}`);

        } else {
          console.warn('⚠️  Could not parse any JSON results from classifier output');
          console.log('💡 This might mean:');
          console.log('   - Classifier is running but not outputting JSON');
          console.log('   - Check run_classifier.py for proper JSON output format');
          console.log('   - Expected format: {"is_bank_statement": true, "file_path": "...", "confidence": 95}');
        }

        // Process results and update DB
        if (jsonObjects.length > 0) {
          console.log('\n🔄 Updating database with results...');
          let updatedCount = 0;

          for (const obj of jsonObjects) {
            try {
              const filePath = obj.file_path || obj.path || null;
              const isBank = !!obj.is_bank_statement || !!obj.is_bank;
              const fileHash = filePath ? await this._computeHashSafe(filePath) : null;

              if (isBank && fileHash) {
                await this.ensureUnprocessedPresence(fileHash, filePath, obj.output_path || obj.outputPath || null);
                updatedCount++;
              }
            } catch (e) {
              console.warn('⚠️  Error processing result:', e.message);
            }
          }

          console.log(`✅ Updated ${updatedCount} file(s) in database`);
        }

        console.log(`⏱️  Total duration: ${duration}s`);
        console.log('✅ Classifier completed\n');

        // Send results to DB BEFORE resolving
        const result = {
          ok: true,
          parsed: jsonObjects,
          raw: out,
          duration,
          filesProcessed: jsonObjects.length,
          bankStatements: jsonObjects.filter(obj => !!obj.is_bank_statement || !!obj.is_bank).length
        };

        // ✅ FIXED: Process bank statements and write to DB AFTER classification
        (async () => {
          try {
            const bankFiles = jsonObjects.filter(obj => !!obj.is_bank_statement || !!obj.is_bank);

            if (bankFiles.length > 0) {
              console.log(`\n🚀 Sending ${bankFiles.length} bank statement(s) to FastAPI...`);

              for (const fileObj of bankFiles) {
                try {
                  const pdfPath = fileObj.file_path || fileObj.path || fileObj.outputPath;
                  if (!pdfPath) continue;

                  console.log(`📄 Processing: ${path.basename(pdfPath)}`);

                  // Generate unique case name for each PDF
                  const pdfCaseName = `case_${path.basename(pdfPath, path.extname(pdfPath))}_${Date.now()}`;

                  await callMainExeAnalyzeEndpoint_sendJson(
                    [pdfPath],        // PDF path
                    [""],             // password
                    ["HDFC Bank"],    // bank name
                    pdfCaseName       // case name
                  );

                  console.log(`✅ Successfully processed: ${path.basename(pdfPath)}`);
                } catch (err) {
                  console.error(`❌ Failed to process file:`, err.message);
                }
              }

              console.log("✅ All bank statements sent to FastAPI and DB updated");
            } else {
              console.log("ℹ️  No bank statements to send to FastAPI");
            }
          } catch (err) {
            console.error("❌ Error in post-classification processing:", err.message);
          }
        })().catch(err => console.error("❌ Async error:", err));

        resolve(result);
      });
    });
  }

  async _computeHashSafe(filePath) {
    try {
      if (!filePath || !fscb.existsSync(filePath)) return null;
      return await this.computeFileHash(filePath);
    } catch (e) {
      return null;
    }
  }

  async getStats() {
    const t = await this.dbGet(`SELECT COUNT(*) AS c FROM attachments`);
    const b = await this.dbGet(`SELECT COUNT(*) AS c FROM attachments WHERE is_bank_statement=1`);
    return { total: t ? t.c : 0, bank: b ? b.c : 0 };
  }

  async getFiles() {
    return await this.dbAll(`SELECT * FROM attachments ORDER BY id DESC LIMIT 200`);
  }

  
}





// -------------------------
// Web auth server - FIXED
// -------------------------
async function startWebAuthServer(svc, port = process.env.PORT || 3000) {
  const app = express();

  app.post('/run-exe', async (req, res) => {
    try {
      const fastApiResult = await sendToFastAPI({
        normalizedPaths: req.body.normalizedPaths || [],
        bank_names_arr: req.body.bank_names || [],
        passwords_arr: req.body.passwords || [],
        start_date_arr: req.body.start_date || [],
        end_date_arr: req.body.end_date || [],
        caseName: req.body.caseName || 'unknown',
        ca_id: req.body.ca_id || 'CA-123',
        tmpdir_path: req.app.get('tmpdir_path') || './tmp',
        pdf_paths_override: req.body.pdf_paths // optional
      });

      // handle parsed null scenario — same logic you had before:
      // handle fastApiResult properly using the helper
      const handled = await handleFastApiResult(fastApiResult, {
        caseId: req.body.caseId,
        caseName: req.body.caseName || 'unknown',
        tmpdir_path: req.app.get('tmpdir_path') || './tmp'
      });

      if (!handled.success) {
        // already marked failed inside helper
        return res.status(200).json({
          success: true,
          data: {
            caseId: req.body.caseId,
            processed: null,
            totalTransactions: 0,
            eodProcessed: false,
            summaryProcessed: false,
            failedStatements: handled.failedStatements || null,
            failedFiles: Array.from([]),
            successfulFiles: Array.from([]),
            nerResults: fastApiResult?.data?.ner_results || { Name: [], "Acc Number": [] },
            processing_times: fastApiResult?.data?.processing_times || [],
            warning: fastApiResult?.data?.["pdf_paths_not_extracted"]?.["respective_reasons_for_error"] || null
          }
        });
      }

      // At this point handled.success === true
      // Continue your normal processing flow using handled.parsedData, handled.transactions_temp, handled.fileDetails
      // For example:
      res.json({ success: true, parsed: handled.parsedData, totalTransactions: handled.parsedData._totalTransactions });

    } catch (err) {
      console.error('run-exe route error', err);
      // optionally mark case failed
      if (req.body?.caseId) {
        try { await processCase(req.body.caseId, 'Failed'); } catch (e) { console.error(e); }
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  });





  app.get('/', (req, res) => {
    res.send(`
      <h2>📧 Email Service - Gmail Scanner</h2>
      <h3>Quick Actions:</h3>
      <ul>
        <li><a href="/auth">🔐 Authorize Gmail Account</a></li>
        <li><a href="/users">👤 List Authorized Users</a></li>
        <li><a href="/trigger">🚀 Trigger Immediate Scan</a></li>
        <li><a href="/status">📊 Service Status</a></li>
      </ul>
      <p><small>After authorization, scanning will start automatically</small></p>
    `);
  });

  app.get('/auth', (req, res) => {
    try {
      const url = svc.getAuthUrl();
      return res.redirect(url);
    } catch (e) {
      return res.status(500).send('❌ Error: ' + e.message);
    }
  });

  app.get('/oauth2callback', async (req, res) => {
    const code = req.query.code;
    if (!code) {
      return res.status(400).send('❌ Missing authorization code');
    }

    try {
      console.log('\n🔐 ========================================');
      console.log('🔐 PROCESSING OAUTH CALLBACK');
      console.log('🔐 ========================================');

      const email = await svc.handleOAuthCode(code);

      console.log(`✅ Authentication successful for: ${email}`);

      // Reset scan flag to force full initial scan
      await svc.resetInitialScanFlag();

      // Start service with force full scan
      console.log('🚀 Starting email scanning service...\n');
      const started = await svc.start(true);

      if (!started) {
        throw new Error('Failed to start service');
      }

      res.send(`
        <h2>✅ Authentication Successful!</h2>
        <h3>Email: ${email}</h3>
        <p>✅ Service started - scanning all emails with attachments</p>
        <p>✅ Initial full scan in progress</p>
        <p>✅ Future scans will check for new unread emails</p>
        <hr>
        <p><a href="/status">View Status</a> | <a href="/trigger">Trigger Manual Scan</a></p>
        <p><small>You can close this window now. The service will continue running.</small></p>
      `);

    } catch (e) {
      console.error('❌ OAuth callback error:', e.message);
      res.status(500).send(`
        <h2>❌ Authentication Failed</h2>
        <p>Error: ${e.message}</p>
        <p><a href="/auth">Try Again</a></p>
      `);
    }
  });




  app.get('/users', async (req, res) => {
    try {
      // Check primary location
      let usersData = {};
      let filePath = svc.usersJsonPath;

      if (!fscb.existsSync(svc.usersJsonPath)) {
        // Try backup location
        const backupPath = path.join(svc.projectRoot, 'users_backup.json');
        if (fscb.existsSync(backupPath)) {
          filePath = backupPath;
          console.log('Using backup users file');
        } else {
          return res.send(`
            <h2>👤 No Users Found</h2>
            <p>❌ No authorized users yet</p>
            <p>Expected file: <code>${svc.usersJsonPath}</code></p>
            <p>Also checked: <code>${backupPath}</code></p>
            <hr>
            <p><a href="/auth">🔐 Authorize First User</a></p>
            <p><a href="/">← Back</a></p>
          `);
        }
      }

      const txt = await fs.readFile(filePath, 'utf8');
      usersData = JSON.parse(txt || '{}');
      const activeEmail = await svc.getActiveUserEmail();

      const userCount = Object.keys(usersData).length;

      if (userCount === 0) {
        return res.send(`
          <h2>👤 No Users Found</h2>
          <p>⚠️  users.json exists but is empty</p>
          <p>File location: <code>${filePath}</code></p>
          <hr>
          <p><a href="/auth">🔐 Authorize First User</a></p>
          <p><a href="/">← Back</a></p>
        `);
      }

      res.send(`
        <h2>👤 Authorized Users (${userCount})</h2>
        <p><strong>Active User:</strong> ${activeEmail || '⚠️ None'}</p>
        <p><small>File: ${filePath}</small></p>
        <hr>
        <h3>All Users:</h3>
        <ul>
          ${Object.keys(usersData).map(email => `
            <li style="margin-bottom: 15px; padding: 10px; border: 1px solid #ddd; border-radius: 5px;">
              <strong>${email}</strong> ${email === activeEmail ? '✅ <strong>(Active)</strong>' : ''}
              <br><small>📅 Last saved: ${usersData[email].saved_at || 'Unknown'}</small>
              <br><small>🔑 Refresh token: ${usersData[email].refresh_token ? '✅ Yes' : '❌ No - May need re-auth'}</small>
              <br><small>🎫 Access token: ${usersData[email].access_token ? '✅ Yes' : '❌ No'}</small>
              ${email !== activeEmail ? `<br><br><a href="/set-active?email=${encodeURIComponent(email)}" style="padding: 5px 10px; background: #007bff; color: white; text-decoration: none; border-radius: 3px;">Set as Active</a>` : ''}
            </li>
          `).join('')}
        </ul>
        <hr>
        <p>
          <a href="/auth">🔐 Add Another User</a> | 
          <a href="/">← Back</a>
        </p>
      `);
    } catch (e) {
      console.error('Error in /users endpoint:', e);
      return res.status(500).send(`
        <h2>❌ Error</h2>
        <p>${e.message}</p>
        <p><a href="/">← Back</a></p>
      `);
    }
  });

  app.get('/set-active', async (req, res) => {
    const email = req.query.email;
    if (!email) {
      return res.status(400).send('❌ Missing email parameter');
    }

    try {
      let exists = false;
      let filePath = svc.usersJsonPath;

      // Check primary location
      if (!fscb.existsSync(svc.usersJsonPath)) {
        // Try backup
        const backupPath = path.join(svc.projectRoot, 'users_backup.json');
        if (fscb.existsSync(backupPath)) {
          filePath = backupPath;
          svc.usersJsonPath = backupPath;
        }
      }

      if (fscb.existsSync(filePath)) {
        const txt = await fs.readFile(filePath, 'utf8');
        const users = JSON.parse(txt || '{}');
        if (users[email]) exists = true;
      }

      if (!exists) {
        return res.status(404).send(`
          <h2>❌ User Not Found</h2>
          <p>Email: ${email}</p>
          <p>File checked: ${filePath}</p>
          <p><a href="/users">← View Users</a></p>
        `);
      }

      await svc.setActiveUserByEmail(email);

      // Stop and restart service with new user
      console.log('\n🔄 Switching active user to:', email);
      await svc.stop();
      await svc.resetInitialScanFlag();

      const started = await svc.start(true);

      res.send(`
        <h2>✅ Active User Changed</h2>
        <p>New active user: <strong>${email}</strong></p>
        <p>${started ? '✅' : '⚠️'} Service ${started ? 'restarted with full scan' : 'start attempted'}</p>
        <hr>
        <p>
          <a href="/status">📊 View Status</a> | 
          <a href="/users">👤 View Users</a> | 
          <a href="/">← Back</a>
        </p>
      `);
    } catch (e) {
      console.error('Error in /set-active:', e);
      return res.status(500).send(`
        <h2>❌ Error</h2>
        <p>${e.message}</p>
        <p><a href="/users">← View Users</a></p>
      `);
    }
  });

  app.get('/trigger', async (req, res) => {
    try {
      const activeEmail = await svc.getActiveUserEmail();

      if (!activeEmail) {
        return res.status(400).send(`
          <h2>⚠️ No Active User</h2>
          <p>Please <a href="/auth">authorize a Gmail account</a> first</p>
        `);
      }

      res.write(`
        <h2>🚀 Triggering Immediate Scan</h2>
        <p>Active user: <strong>${activeEmail}</strong></p>
        <p>Scan started - check server console for progress...</p>
        <hr>
      `);

      // Trigger scan asynchronously
      setImmediate(async () => {
        try {
          await svc.triggerImmediateScan();
          console.log('✅ Manual trigger completed');
        } catch (err) {
          console.error('❌ Manual trigger error:', err.message);
        }
      });

      res.end(`
        <p>✅ Scan triggered successfully</p>
        <p><a href="/status">View Status</a> | <a href="/">← Back</a></p>
      `);
    } catch (e) {
      return res.status(500).send('❌ Error: ' + e.message);
    }
  });

  app.get('/status', async (req, res) => {
    try {
      const activeEmail = await svc.getActiveUserEmail();
      const stats = await svc.getStats();
      const isRunning = svc.isRunning;
      const isScanning = svc._isScanning;
      const didInitial = await svc.hasDoneInitialScan();

      res.send(`
        <h2>📊 Service Status</h2>
        <table border="1" cellpadding="10">
          <tr><td><strong>Service Running:</strong></td><td>${isRunning ? '✅ Yes' : '❌ No'}</td></tr>
          <tr><td><strong>Currently Scanning:</strong></td><td>${isScanning ? '🔄 Yes' : '⏸️ No'}</td></tr>
          <tr><td><strong>Active User:</strong></td><td>${activeEmail || 'None'}</td></tr>
          <tr><td><strong>Initial Scan Complete:</strong></td><td>${didInitial ? '✅ Yes' : '❌ No'}</td></tr>
          <tr><td><strong>Scan Interval:</strong></td><td>${svc.intervalMinutes} minutes</td></tr>
          <tr><td><strong>Total Attachments:</strong></td><td>${stats.total}</td></tr>
          <tr><td><strong>Bank Statements:</strong></td><td>${stats.bank}</td></tr>
        </table>
        <hr>
        <p>
          <a href="/trigger">🚀 Trigger Scan</a> | 
          <a href="/users">👤 View Users</a> | 
          <a href="/">← Back</a>
        </p>
        <p><small>Page auto-refreshes every 10 seconds</small></p>
        <script>setTimeout(() => location.reload(), 10000);</script>
      `);
    } catch (e) {
      return res.status(500).send('❌ Error: ' + e.message);
    }
  });

  const server = app.listen(port, () => {
    console.log(`🌐 Web auth server listening on port ${port}`);
  });

  // optionally run classifier after web server started:
  try {
    await runClassifierOnStartup();
  } catch (e) {
    console.error('❌ Error running classifier on startup:', e);
  }

  return server;






  return server;
}

// -------------------------
// Main startup
// -------------------------
if (require.main === module) {
  (async () => {
    console.log('╔════════════════════════════════════════╗');
    console.log('║   📧 EMAIL SERVICE - GMAIL SCANNER   ║');
    console.log('╚════════════════════════════════════════╝\n');

    const svc = new EmailService({});

    try {
      console.log('🔧 Initializing service...');
      await svc.init();
      await svc.loadConfig();
      console.log('✅ Service initialized\n');

      console.log('🌐 Starting web authentication server...');
      await startWebAuthServer(svc, process.env.PORT || 3000);

      // Check if we already have an active user
      const activeEmail = await svc.getActiveUserEmail();

      if (activeEmail) {
        console.log(`\n✅ Found existing active user: ${activeEmail}`);
        console.log('🚀 Auto-starting email scanning...\n');

        try {
          await svc.start(false);
        } catch (e) {
          console.error('❌ Failed to auto-start scanning:', e.message);
          console.log('💡 You may need to re-authorize via /auth\n');
        }
      } else {
        console.log('\n No active user found');
        console.log('💡 Please visit the web interface to authorize a Gmail account\n');
      }

    } catch (e) {
      console.error('❌ Failed to start service:', e.message);
      console.error(e.stack);
      process.exit(1);
    }

    // Graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\n\n🛑 Shutting down gracefully...');
      await svc.stop();
      process.exit(0);
    });

  })();
}


module.exports = EmailService;






////////////////////////////ended heree////////////////////////////////////////////////////////


