// API KEY & Configuration
const NEIS_API_KEY = 'b337fff3f7a344579f45e8a21409f58f';
const BASE_URL = 'https://open.neis.go.kr/hub';

// Allergy Mapping Table (NEIS official index numbers)
const ALLERGY_MAP = {
  1: "난류",
  2: "우유",
  3: "메밀",
  4: "땅콩",
  5: "대두",
  6: "밀",
  7: "고등어",
  8: "게",
  9: "새우",
  10: "돼지고기",
  11: "복숭아",
  12: "토마토",
  13: "아황산류",
  14: "호두",
  15: "닭고기",
  16: "쇠고기",
  17: "오징어",
  18: "조개류(굴,전복,홍합 등)",
  19: "잣"
};

// Global App State
let appState = {
  selectedSchool: null, // { officeCode, schoolCode, schoolName, regionName }
  selectedAllergies: [], // Array of numbers (allergy IDs)
  currentDate: '' // YYYY-MM-DD
};

// DOM Elements
const schoolSearchInput = document.getElementById('school-search-input');
const btnSearchSchool = document.getElementById('btn-search-school');
const schoolSearchResults = document.getElementById('school-search-results');
const selectedSchoolInfo = document.getElementById('selected-school-info');
const txtSelectedSchoolName = document.getElementById('txt-selected-school-name');
const txtSelectedSchoolRegion = document.getElementById('txt-selected-school-region');
const mealDateInput = document.getElementById('meal-date-input');
const mealLoader = document.getElementById('meal-loader');
const mealEmptyState = document.getElementById('meal-empty-state');
const mealCardsWrapper = document.getElementById('meal-cards-wrapper');
const allergyCheckboxContainer = document.getElementById('allergy-checkbox-container');
const btnSaveAllergy = document.getElementById('btn-save-allergy');
const btnResetAllergy = document.getElementById('btn-reset-allergy');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  initDate();
  initAllergyTab();
  loadLocalStorage();
  setupEventListeners();
  
  // If school is already selected, fetch meal automatically
  if (appState.selectedSchool) {
    updateSchoolUI();
    fetchMealData();
  }
});

// Set default date to today
function initDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  
  appState.currentDate = `${year}-${month}-${day}`;
  mealDateInput.value = appState.currentDate;
}

// Populate Allergy Checkboxes dynamically
function initAllergyTab() {
  allergyCheckboxContainer.innerHTML = '';
  Object.keys(ALLERGY_MAP).forEach(id => {
    const name = ALLERGY_MAP[id];
    
    const allergyItem = document.createElement('div');
    allergyItem.className = 'allergy-item';
    allergyItem.innerHTML = `
      <input type="checkbox" id="allergy-${id}" value="${id}">
      <label for="allergy-${id}" class="allergy-label">
        <span class="allergy-num">${id}</span>
        <span class="allergy-name">${name}</span>
      </label>
    `;
    allergyCheckboxContainer.appendChild(allergyItem);
  });
}

// Load configurations from localStorage
function loadLocalStorage() {
  const savedSchool = localStorage.getItem('selectedSchool');
  if (savedSchool) {
    appState.selectedSchool = JSON.parse(savedSchool);
  }

  const savedAllergies = localStorage.getItem('selectedAllergies');
  if (savedAllergies) {
    appState.selectedAllergies = JSON.parse(savedAllergies).map(Number);
    // Check checkboxes
    appState.selectedAllergies.forEach(id => {
      const checkbox = document.getElementById(`allergy-${id}`);
      if (checkbox) checkbox.checked = true;
    });
  }
}

// Event Listeners Setup
function setupEventListeners() {
  // Tab Navigation
  document.querySelectorAll('.tab-button').forEach(button => {
    button.addEventListener('click', (e) => {
      const targetTab = e.currentTarget.getAttribute('data-tab');
      
      // Update Tab Navigation Buttons
      document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
      e.currentTarget.classList.add('active');
      
      // Update Tab Panes
      document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));
      document.getElementById(targetTab).classList.add('active');
    });
  });

  // School Search on Button Click
  btnSearchSchool.addEventListener('click', performSchoolSearch);

  // School Search on Enter key
  schoolSearchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      performSchoolSearch();
    }
  });

  // Date Change Event
  mealDateInput.addEventListener('change', (e) => {
    appState.currentDate = e.target.value;
    if (appState.selectedSchool) {
      fetchMealData();
    }
  });

  // Save Allergy Settings
  btnSaveAllergy.addEventListener('click', () => {
    const checkedBoxes = allergyCheckboxContainer.querySelectorAll('input[type="checkbox"]:checked');
    const selectedIds = Array.from(checkedBoxes).map(cb => Number(cb.value));
    
    appState.selectedAllergies = selectedIds;
    localStorage.setItem('selectedAllergies', JSON.stringify(selectedIds));
    
    alert('알러지 유발 성분 정보가 성공적으로 저장되었습니다!');
    
    // Refresh meals to apply new allergy highlights if school is selected
    if (appState.selectedSchool) {
      fetchMealData();
    }
  });

  // Reset Allergy Settings
  btnResetAllergy.addEventListener('click', () => {
    allergyCheckboxContainer.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.checked = false;
    });
    appState.selectedAllergies = [];
    localStorage.removeItem('selectedAllergies');
    alert('알러지 설정이 초기화되었습니다.');
    
    if (appState.selectedSchool) {
      fetchMealData();
    }
  });

  // Close search results dropdown when clicking outside
  document.addEventListener('click', (e) => {
    if (!schoolSearchInput.contains(e.target) && !schoolSearchResults.contains(e.target) && !btnSearchSchool.contains(e.target)) {
      schoolSearchResults.classList.add('hidden');
    }
  });
}

// Search School from NEIS API
async function performSchoolSearch() {
  const query = schoolSearchInput.value.trim();
  if (!query) {
    alert('학교 이름을 입력해 주세요.');
    return;
  }

  schoolSearchResults.innerHTML = '<li style="justify-content: center; color: var(--text-secondary);">검색 중...</li>';
  schoolSearchResults.classList.remove('hidden');

  try {
    const url = `${BASE_URL}/schoolInfo?KEY=${NEIS_API_KEY}&Type=json&pIndex=1&pSize=50&SCHUL_NM=${encodeURIComponent(query)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.schoolInfo) {
      const schools = data.schoolInfo[1].row;
      displaySchoolSearchResults(schools);
    } else {
      schoolSearchResults.innerHTML = '<li style="justify-content: center; color: var(--text-secondary);">검색 결과가 없습니다.</li>';
    }
  } catch (error) {
    console.error('School search failed:', error);
    schoolSearchResults.innerHTML = '<li style="justify-content: center; color: var(--danger);">검색 과정에서 에러가 발생했습니다.</li>';
  }
}

// Display school search dropdown results
function displaySchoolSearchResults(schools) {
  schoolSearchResults.innerHTML = '';
  
  schools.forEach(school => {
    const li = document.createElement('li');
    li.innerHTML = `
      <div>
        <div class="school-title">${school.SCHUL_NM}</div>
        <div class="school-subtitle">${school.LCTN_SC_NM} | ${school.ENG_SCHUL_NM || '공립/사립'}</div>
      </div>
      <svg viewBox="0 0 24 24" width="16" height="16" stroke="var(--primary)" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="9 18 15 12 9 6"></polyline>
      </svg>
    `;
    
    li.addEventListener('click', () => {
      appState.selectedSchool = {
        officeCode: school.ATPT_OFCDC_SC_CODE,
        schoolCode: school.SD_SCHUL_CODE,
        schoolName: school.SCHUL_NM,
        regionName: school.LCTN_SC_NM
      };
      
      localStorage.setItem('selectedSchool', JSON.stringify(appState.selectedSchool));
      updateSchoolUI();
      schoolSearchResults.classList.add('hidden');
      schoolSearchInput.value = '';
      
      fetchMealData();
    });
    
    schoolSearchResults.appendChild(li);
  });
}

// Update School UI when selected
function updateSchoolUI() {
  if (appState.selectedSchool) {
    txtSelectedSchoolName.textContent = appState.selectedSchool.schoolName;
    txtSelectedSchoolRegion.textContent = `(${appState.selectedSchool.regionName})`;
    selectedSchoolInfo.classList.remove('hidden');
  } else {
    selectedSchoolInfo.classList.add('hidden');
  }
}

// Parse dish string from NEIS (extract name and allergen codes)
function parseDish(dishStr) {
  let menuName = dishStr;
  let allergyCodes = [];
  
  // 1. Matches trailing parentheses with allergy numbers (e.g. "육개장 (1.5.6.13.16)" or "현미밥 (5)")
  const parenRegex = /\s*\((\d+[\d.]*)\)$/;
  const parenMatch = dishStr.match(parenRegex);
  
  if (parenMatch) {
    const allergyPart = parenMatch[0];
    menuName = dishStr.replace(allergyPart, '').trim();
    const numsStr = parenMatch[1];
    allergyCodes = numsStr.split('.').filter(x => x).map(Number);
  } else {
    // 2. Matches trailing numbers separated by dots (e.g. "돈육김치찌개5.9.10.13.")
    const dotRegex = /([0-9]+\.)+$/;
    const dotMatch = dishStr.match(dotRegex);
    if (dotMatch) {
      const allergyPart = dotMatch[0];
      menuName = dishStr.replace(allergyPart, '').trim();
      allergyCodes = allergyPart.split('.').filter(x => x).map(Number);
    }
  }
  
  return {
    name: menuName,
    allergies: allergyCodes
  };
}

// Fetch Meal Data from NEIS API
async function fetchMealData() {
  if (!appState.selectedSchool) return;

  const dateStr = appState.currentDate.replace(/-/g, ''); // Convert YYYY-MM-DD to YYYYMMDD
  
  // Show Loader
  mealLoader.classList.remove('hidden');
  mealEmptyState.classList.add('hidden');
  mealCardsWrapper.classList.add('hidden');
  mealCardsWrapper.innerHTML = '';

  try {
    const url = `${BASE_URL}/mealServiceDietInfo?KEY=${NEIS_API_KEY}&Type=json&ATPT_OFCDC_SC_CODE=${appState.selectedSchool.officeCode}&SD_SCHUL_CODE=${appState.selectedSchool.schoolCode}&MLSV_YMD=${dateStr}`;
    const response = await fetch(url);
    const data = await response.json();

    mealLoader.classList.add('hidden');

    if (data.mealServiceDietInfo) {
      const meals = data.mealServiceDietInfo[1].row;
      renderMealCards(meals);
    } else {
      mealEmptyState.classList.remove('hidden');
    }
  } catch (error) {
    console.error('Fetching meals failed:', error);
    mealLoader.classList.add('hidden');
    mealEmptyState.innerHTML = `
      <svg viewBox="0 0 24 24" width="64" height="64" stroke="var(--danger)" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
      <h3>식단 정보를 불러오지 못했습니다</h3>
      <p>네트워크 상태를 확인하거나 잠시 후 다시 시도해 주세요.</p>
    `;
    mealEmptyState.classList.remove('hidden');
  }
}

// Render meal card components
function renderMealCards(meals) {
  mealCardsWrapper.innerHTML = '';
  
  // Sort meals by meal type code (1: Breakfast, 2: Lunch, 3: Dinner)
  meals.sort((a, b) => Number(a.MMEAL_SC_CODE) - Number(b.MMEAL_SC_CODE));
  
  meals.forEach(meal => {
    const mealCard = document.createElement('div');
    mealCard.className = 'meal-card';
    
    // Header class styling based on Breakfast, Lunch, Dinner
    let headerTypeClass = 'lunch';
    if (meal.MMEAL_SC_CODE === '1') headerTypeClass = 'breakfast';
    if (meal.MMEAL_SC_CODE === '3') headerTypeClass = 'dinner';
    
    // Parse menu HTML string into array
    const dishItems = meal.DDISH_NM.split(/<br\s*\/?>/i);
    
    let menuListHTML = '';
    
    dishItems.forEach(item => {
      const cleanedItem = item.trim();
      if (!cleanedItem) return;
      
      const parsed = parseDish(cleanedItem);
      
      // Check if this menu item contains user's selected allergens
      const hasAllergyConflict = parsed.allergies.some(code => appState.selectedAllergies.includes(code));
      
      const itemClass = hasAllergyConflict ? 'menu-item allergy-alert' : 'menu-item';
      
      // Format allergy labels
      let tagHTML = '';
      if (parsed.allergies.length > 0) {
        tagHTML = `<div class="allergy-indicator-tags">`;
        parsed.allergies.forEach(code => {
          const isDanger = appState.selectedAllergies.includes(code);
          const allergyLabel = ALLERGY_MAP[code] || `기타(${code})`;
          tagHTML += `<span class="allergy-tag ${isDanger ? 'danger' : 'safe'}">${allergyLabel}</span>`;
        });
        tagHTML += `</div>`;
      }
      
      menuListHTML += `
        <li class="${itemClass}">
          <span class="dish-name">${parsed.name}</span>
          ${tagHTML}
        </li>
      `;
    });
    
    mealCard.innerHTML = `
      <div class="meal-card-header ${headerTypeClass}">
        <span class="meal-type">${meal.MMEAL_SC_NM}</span>
        <span class="meal-calories">${meal.CAL_INFO || 'N/A Kcal'}</span>
      </div>
      <div class="meal-card-body">
        <ul class="menu-list">
          ${menuListHTML}
        </ul>
      </div>
    `;
    
    mealCardsWrapper.appendChild(mealCard);
  });
  
  mealCardsWrapper.classList.remove('hidden');
}
