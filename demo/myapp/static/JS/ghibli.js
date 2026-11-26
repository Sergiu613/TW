"use strict";
// API Card
// API Name:          Studio Ghibli API
// Base URL:          https://ghibliapi.vercel.app
// Endpoint used:     /films?limit=50  (+ /people?limit=250 for the Promise.all bonus)
// HTTP method:       GET
// Status code seen:  200
// Fields used:       films:  id, title, original_title, image, director, release_date, rt_score
//                    people: name, films
//
const TIMEOUT_MS = 5000;
async function getJSON(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        return await response.json();
    }
    catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
            throw new Error(`Request timed out after ${TIMEOUT_MS / 1000} seconds`);
        }
        throw err;
    }
    finally {
        clearTimeout(timer);
    }
}
const statusEl = document.getElementById("status");
const resultsEl = document.getElementById("results");
function setStatus(text) {
    statusEl.textContent = text;
}
function createCard(film, characterCount) {
    const card = document.createElement("div");
    card.className = "card";
    const poster = document.createElement("img");
    poster.src = film.image;
    poster.alt = `Poster: ${film.title}`;
    poster.loading = "lazy";
    const title = document.createElement("h3");
    title.textContent = film.title;
    const originalTitle = document.createElement("p");
    originalTitle.className = "original-title";
    originalTitle.textContent = film.original_title;
    const director = document.createElement("p");
    director.textContent = `Regizor: ${film.director}`;
    const year = document.createElement("p");
    year.textContent = `An: ${film.release_date}`;
    const characters = document.createElement("p");
    characters.textContent = `Personaje: ${characterCount}`;
    const score = document.createElement("span");
    score.className = "score";
    score.textContent = `RT ${film.rt_score}%`;
    card.appendChild(poster);
    card.appendChild(title);
    card.appendChild(originalTitle);
    card.appendChild(director);
    card.appendChild(year);
    card.appendChild(characters);
    card.appendChild(score);
    return card;
}
const exportBtn = document.getElementById("exportBtn");
// What is currently displayed - used by the CSV export
let shownFilms = [];
let shownCounts = new Map();
function render(films, counts) {
    resultsEl.innerHTML = "";
    shownFilms = films;
    shownCounts = counts;
    exportBtn.disabled = films.length === 0;
    if (films.length === 0) {
        setStatus("No results found.");
        return;
    }
    films.forEach(film => resultsEl.appendChild(createCard(film, counts.get(film.id) ?? 0)));
    setStatus(`Loaded ${films.length} result(s).`);
}
const searchForm = document.getElementById("searchForm");
const queryInput = document.getElementById("queryInput");
const searchBtn = document.getElementById("searchBtn");
const BASE_URL = "https://ghibliapi.vercel.app";
const FILMS_LIMIT = "50";
const PEOPLE_LIMIT = "250";
function buildURL(endpoint, limit) {
    return `${BASE_URL}${endpoint}?limit=${encodeURIComponent(limit)}`;
}
// Count the characters of each film: film id -> number of people
function countCharacters(people) {
    const counts = new Map();
    people.forEach(person => {
        person.films.forEach(filmUrl => {
            const filmId = filmUrl.split("/").pop() ?? "";
            counts.set(filmId, (counts.get(filmId) ?? 0) + 1);
        });
    });
    return counts;
}
function filterFilms(films, query) {
    const q = query.toLowerCase();
    return films.filter(film => film.title.toLowerCase().includes(q) ||
        film.director.toLowerCase().includes(q));
}
async function search() {
    const query = queryInput.value.trim();
    if (!query) {
        setStatus("Please enter a search term.");
        return;
    }
    searchBtn.disabled = true;
    exportBtn.disabled = true;
    setStatus("Loading...");
    resultsEl.innerHTML = "";
    try {
        // Bonus: both requests run in parallel; if either fails, the whole search fails
        const [filmData, peopleData] = await Promise.all([
            getJSON(buildURL("/films", FILMS_LIMIT)),
            getJSON(buildURL("/people", PEOPLE_LIMIT)),
        ]);
        const films = filterFilms(filmData, query);
        render(films, countCharacters(peopleData));
        localStorage.setItem("lastQuery", query);
    }
    catch (err) {
        shownFilms = [];
        const msg = err instanceof Error ? err.message : "Unknown error";
        setStatus(`Load failed: ${msg}`);
    }
    finally {
        searchBtn.disabled = false;
    }
}
searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    search();
});
// Bonus: CSV export with the Blob API
// Wrap a value in quotes and double any quotes inside it (CSV escaping)
function csvField(value) {
    return `"${String(value).replace(/"/g, '""')}"`;
}
function exportCSV() {
    if (shownFilms.length === 0) {
        return;
    }
    const header = ["Title", "Original title", "Director", "Year", "RT score", "Characters"];
    const rows = shownFilms.map(film => [
        film.title,
        film.original_title,
        film.director,
        film.release_date,
        film.rt_score,
        shownCounts.get(film.id) ?? 0,
    ]);
    const csv = [header, ...rows]
        .map(row => row.map(csvField).join(","))
        .join("\r\n");
    // "\uFEFF" (BOM) makes Excel read the Japanese titles correctly as UTF-8
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ghibli_films.csv";
    link.click();
    URL.revokeObjectURL(url);
}
exportBtn.addEventListener("click", exportCSV);
window.addEventListener("DOMContentLoaded", () => {
    const lastQuery = localStorage.getItem("lastQuery");
    if (lastQuery) {
        queryInput.value = lastQuery;
        search();
    }
});
