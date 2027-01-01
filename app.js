const SECRET_PRO_CODE = "MEDPHARM2027";
let isProUser = localStorage.getItem("drugcalc_pro") === "true";
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("unlock") === SECRET_PRO_CODE) {
  localStorage.setItem("drugcalc_pro", "true");
  isProUser = true;
  window.history.replaceState({}, document.title, window.location.pathname);
  alert("DrugCalc Pro Unlocked! All 1,079 drugs are now active.");
}
function promptProCode() {
  const code = prompt("Enter your DrugCalc Pro Activation Code:");
  if (code && code.trim().toUpperCase() === SECRET_PRO_CODE) {
    localStorage.setItem("drugcalc_pro", "true");
    isProUser = true;
    alert("Pro Activated! Refreshing...");
    location.reload();
  } else if (code) { alert("Invalid code."); }
}
let DRUG_DATABASE = [], selectedDrug = null;

const drugSearch = document.getElementById("drugSearch");
const autocompleteList = document.getElementById("autocompleteList");
const patientWeight = document.getElementById("patientWeight");
const patientAge = document.getElementById("patientAge");
const ageUnit = document.getElementById("ageUnit");
const presetSelect = document.getElementById("presetSelect");
const stockMg = document.getElementById("stockMg");
const stockVol = document.getElementById("stockVol");
const stockUnit = document.getElementById("stockUnit");
const outputSection = document.getElementById("outputSection");
fetch("./drugs.json")
  .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
  .then(data => {
    DRUG_DATABASE = data;
    drugSearch.disabled = false;
    drugSearch.placeholder = "Search drug, brand, or condition (e.g. Ranferon, Malaria, Anemia)...";
  })
  .catch(err => { drugSearch.placeholder = "Error loading drugs.json: " + err.message; });

drugSearch.addEventListener("input", () => {
  const q = drugSearch.value.trim().toLowerCase();
  autocompleteList.innerHTML = "";
  if (!q) { autocompleteList.style.display = "none"; return; }

  const matches = DRUG_DATABASE.filter(d =>
    d.inn_name.toLowerCase().includes(q) ||
    d.aliases.some(a => a.toLowerCase().includes(q)) ||
    d.category.toLowerCase().includes(q) ||
    (d.monograph && d.monograph.indications && d.monograph.indications.some(ind => ind.toLowerCase().includes(q)))
  );

  if (!matches.length) {
    autocompleteList.innerHTML = `
      <div class="autocomplete-item" style="cursor:default;">
        <strong>Not finding what you're looking for?</strong><br>
        <small style="color:var(--muted);">No drug, brand, or clinical indication matched "<em>${q}</em>". Try searching by generic INN name (e.g., <em>Paracetamol</em>), brand name (e.g., <em>Ranferon</em>), or disease/indication (e.g., <em>anemia</em>, <em>malaria</em>, <em>sepsis</em>).</small>
      </div>`;
  } else {
    matches.forEach(d => {
      const matchedIndication = d.monograph && d.monograph.indications
        ? d.monograph.indications.find(ind => ind.toLowerCase().includes(q))
        : null;
      const indicationBadge = matchedIndication
        ? `<br><small style="color:#0f4c81;"><strong>Indication match:</strong> ${matchedIndication}</small>`
        : "";

      const div = document.createElement("div");
      div.className = "autocomplete-item";
      const isFree = isProUser || (DRUG_DATABASE.indexOf(d) % 4 === 0);
      const proBadge = isFree ? "" : `<span style="background:#d97706;color:#fff;font-size:11px;padding:2px 6px;border-radius:4px;margin-left:6px;font-weight:bold;">PRO</span>`;
      div.innerHTML = `<strong>${d.inn_name}</strong>${proBadge} <small>Brands: ${d.aliases.join(", ")} ? ${d.category}</small>${indicationBadge}`;
      div.addEventListener("click", () => selectDrug(d));
      autocompleteList.appendChild(div);
    });
  }
  autocompleteList.style.display = "block";
});

document.addEventListener("click", e => {
  if (!e.target.closest(".search-wrapper")) autocompleteList.style.display = "none";
});

function selectDrug(drug) {
  selectedDrug = drug;
  drugSearch.value = drug.inn_name;
  autocompleteList.style.display = "none";
  presetSelect.innerHTML = `<option value="custom">-- Custom Concentration --</option>`;
  drug.presets.forEach((p, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = p.label;
    presetSelect.appendChild(opt);
  });
  if (drug.presets.length) { presetSelect.value = "0"; applyPreset(0); }
  renderMonograph(drug);
  calculateDose();
}

presetSelect.addEventListener("change", () => {
  if (presetSelect.value !== "custom" && selectedDrug) {
    applyPreset(parseInt(presetSelect.value, 10));
    calculateDose();
  }
});

function applyPreset(i) {
  const p = selectedDrug.presets[i];
  stockMg.value = p.mg; stockVol.value = p.vol; stockUnit.value = p.unit;
}

[patientWeight, patientAge, ageUnit, stockMg, stockVol, stockUnit].forEach(el => {
  el.addEventListener("input", calculateDose);
  el.addEventListener("change", calculateDose);
});

function calculateDose() {
  if (!selectedDrug) return;
  if (!isProUser && (DRUG_DATABASE.indexOf(selectedDrug) % 4 !== 0)) {
    outputSection.classList.remove("hidden");
    document.getElementById("selectedDrugHeader").textContent = `${selectedDrug.inn_name} (${selectedDrug.category})`;
    document.getElementById("calculatedOutput").innerHTML = `?? Pro Drug (${DRUG_DATABASE.length} Total Drugs)`;
    document.getElementById("calculatedDetails").innerHTML = `<p style="margin:8px 0;">Unlock all <strong>${DRUG_DATABASE.length} drugs</strong> & full monographs offline.</p><a href="https://selar.com/p59147sd11" target="_blank" style="display:inline-block;background:#0f4c81;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold;margin-right:8px;">Buy Pro (M-Pesa / Card)</a><button onclick="promptProCode()" style="background:#e2e8f0;color:#0f172a;border:none;padding:10px 14px;border-radius:6px;font-weight:bold;cursor:pointer;">Enter Code</button>`;
    return;
  }
  outputSection.classList.remove("hidden");
  const weight = parseFloat(patientWeight.value);
  const rawAge = parseFloat(patientAge.value);
  const ageInMonths = isNaN(rawAge) ? null : (ageUnit.value === "years" ? rawAge * 12 : rawAge);
  const mgPerUnit = parseFloat(stockMg.value);
  const volPerUnit = parseFloat(stockVol.value);
  const formUnit = stockUnit.value;
  const alertsContainer = document.getElementById("alertsContainer");
  alertsContainer.innerHTML = "";
  document.getElementById("selectedDrugHeader").textContent = `${selectedDrug.inn_name} (${selectedDrug.category})`;

  if (isNaN(weight) || weight <= 0) {
    document.getElementById("calculatedOutput").textContent = "Enter patient weight (kg)";
    document.getElementById("calculatedDetails").textContent = "Weight is required to compute safe pediatric/adult dosing.";
    return;
  }

  const isPediatric = ageInMonths !== null ? ageInMonths < 216 : weight < 40;
  let singleDoseMg = 0, freqHours = 8, ruleNote = "";

  if (ageInMonths !== null && selectedDrug.dosing.pediatric.min_age_months && ageInMonths < selectedDrug.dosing.pediatric.min_age_months) {
    addAlert("danger", `<strong>Age Restriction Warning:</strong> Minimum recommended age for ${selectedDrug.inn_name} is ${selectedDrug.dosing.pediatric.min_age_months} months.`);
  }
  if (isPediatric && selectedDrug.dosing.pediatric.pediatric_warning) {
    addAlert("danger", `<strong>Pediatric Precaution:</strong> ${selectedDrug.dosing.pediatric.pediatric_warning}`);
  }
if (selectedDrug.protocol_only) {
    if (!isPediatric && selectedDrug.dosing.pediatric.pediatric_warning) {
      addAlert("warn", `<strong>Clinical Protocol:</strong> ${selectedDrug.dosing.pediatric.pediatric_warning}`);
    }
    document.getElementById("calculatedOutput").textContent = "Protocol-Guided / Titrated Dosing";
    document.getElementById("calculatedDetails").textContent = "Individualized dosing required. Review clinical protocol and monograph below.";
    return;
  }
  if (isPediatric) {
    const ped = selectedDrug.dosing.pediatric;
    freqHours = ped.frequency_hours;
    singleDoseMg = weight * ped.mg_per_kg_per_dose;
    ruleNote = `Pediatric weight-based rule: ${ped.mg_per_kg_per_dose} mg/kg every ${freqHours} hours.`;
    if (singleDoseMg > ped.max_single_mg) {
      singleDoseMg = ped.max_single_mg;
      addAlert("warn", `<strong>Max Dose Capped:</strong> Weight-based dose exceeded maximum single dose and was capped at <strong>${ped.max_single_mg} mg</strong>.`);
    }
  } else {
    const adult = selectedDrug.dosing.adult;
    freqHours = adult.frequency_hours;
    singleDoseMg = adult.fixed_single_mg;
    ruleNote = `Standard adult fixed dose: ${adult.fixed_single_mg} mg every ${freqHours} hours (Max ${adult.max_daily_mg} mg/24h).`;
    if (weight < 45) addAlert("warn", `<strong>Low Adult Weight Notice:</strong> Patient weighs under 45 kg. Consider weight-adjusted dosing to prevent toxicity.`);
  }

  const dosesPerDay = Math.round(24 / freqHours);
  const totalDailyMg = singleDoseMg * dosesPerDay;

  if (!isNaN(mgPerUnit) && mgPerUnit > 0 && !isNaN(volPerUnit) && volPerUnit > 0) {
    const amountToGive = (singleDoseMg / mgPerUnit) * volPerUnit;
    const roundedAmount = formUnit === "mL" ? amountToGive.toFixed(1) : amountToGive.toFixed(2);
    document.getElementById("calculatedOutput").textContent = `Give ${roundedAmount} ${formUnit} (${Math.round(singleDoseMg)} mg) every ${freqHours} hours`;
    document.getElementById("calculatedDetails").innerHTML = `<strong>Total Daily Dose:</strong> ${Math.round(totalDailyMg)} mg/day (${dosesPerDay} doses/24h) â€¢ <strong>Stock:</strong> ${mgPerUnit} mg per ${volPerUnit} ${formUnit}<br><span style="color:var(--muted)">${ruleNote}</span>`;
    if ((formUnit === "tablet" || formUnit === "capsule") && amountToGive % 0.5 !== 0) {
      addAlert("warn", `<strong>Formulation Notice:</strong> ${roundedAmount} ${formUnit} is an uneven fraction. Consider switching to an oral liquid/suspension for accurate dosing.`);
    }
  } else {
    document.getElementById("calculatedOutput").textContent = `Single Dose: ${Math.round(singleDoseMg)} mg every ${freqHours} hours`;
    document.getElementById("calculatedDetails").textContent = `Enter valid stock strength above to calculate exact mL or tablets.`;
  }
}

function addAlert(type, html) {
  const div = document.createElement("div");
  div.className = `alert alert-${type}`;
  div.innerHTML = html;
  document.getElementById("alertsContainer").appendChild(div);
}

function renderMonograph(drug) {
  document.getElementById("monographTitle").textContent = `Clinical Monograph: ${drug.inn_name}`;
  populateList("listIndications", drug.monograph.indications);
  populateList("listContraindications", drug.monograph.contraindications);
  populateList("listSideEffects", drug.monograph.side_effects);
  populateList("listAdverseEffects", drug.monograph.adverse_effects);
}

function populateList(id, items) {
  const ul = document.getElementById(id);
  ul.innerHTML = "";
  items.forEach(item => { const li = document.createElement("li"); li.textContent = item; ul.appendChild(li); });
}
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(() => console.log("Offline PWA Service Worker registered."))
      .catch(err => console.error("SW registration failed:", err));
  });
}
let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

document.addEventListener("click", async (e) => {
  const btn = e.target.closest("#installAppBtn, .install-btn");
  if (!btn) return;

  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === "accepted") btn.style.display = "none";
    deferredInstallPrompt = null;
  } else {
    alert(
      "To install DrugCalc on Windows / Mobile:\n\n" +
      "â€¢ Windows (Chrome / Edge): Click the Install icon (âŠ•) on the right side of the browser address bar, or click Menu (â‹®) â†’ Save and share â†’ Install page as app.\n" +
      "â€¢ Android: Tap Menu (â‹®) â†’ Install app.\n" +
      "â€¢ iPhone: Tap Share â†’ Add to Home Screen."
    );
  }
});

window.addEventListener("appinstalled", () => {
  const btn = document.getElementById("installAppBtn");
  if (btn) btn.style.display = "none";
  deferredInstallPrompt = null;
});

// Show button on iOS Safari so iPhone users also see installation instructions
const installBtn = document.getElementById("installAppBtn");
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
if (isIOS && !isStandalone && installBtn) {
  installBtn.style.display = "inline-flex";
}

