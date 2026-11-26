// API Card
// API Name:          Studio Ghibli API
// Base URL:          https://ghibliapi.vercel.app
// Endpoint used:     /films?limit=50  (+ /people?limit=250 for the Promise.all bonus)
// HTTP method:       GET
// Status code seen:  200
// Fields used:       films:  id, title, original_title, image, director, release_date, rt_score
//                    people: name, films
//

interface Film {
    id: string;
    title: string;
    original_title: string;
    image: string;          // poster image URL
    director: string;
    release_date: string;   // year as a string, e.g. "1986"
    rt_score: string;       // Rotten Tomatoes score as a string, e.g. "95"
}

type FilmResponse = Film[];

// One character from GET /people
interface Person {
    name: string;
    films: string[];        // film URLs, e.g. "https://ghibliapi.vercel.app/films/<id>"
}

type PeopleResponse = Person[];

const TIMEOUT_MS = 5000; 
async function getJSON<T>(url: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const response = await fetch(url, { signal: controller.signal });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return await response.json() as T;
    } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
            throw new Error(`Request timed out after ${TIMEOUT_MS / 1000} seconds`);
        }
        throw err; 
    } finally {
        clearTimeout(timer);
    }
}

const statusEl = document.getElementById("status") as HTMLParagraphElement;
const resultsEl = document.getElementById("results") as HTMLDivElement;

function setStatus(text: string): void {
    statusEl.textContent = text;
}

function createCard(film: Film, characterCount: number): HTMLElement {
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

const exportBtn = document.getElementById("exportBtn") as HTMLButtonElement;

// What is currently displayed - used by the CSV export
let shownFilms: Film[] = [];
let shownCounts = new Map<string, number>();

function render(films: Film[], counts: Map<string, number>): void {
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

const searchForm = document.getElementById("searchForm") as HTMLFormElement;
const queryInput = document.getElementById("queryInput") as HTMLInputElement;
const searchBtn = document.getElementById("searchBtn") as HTMLButtonElement;

const BASE_URL = "https://ghibliapi.vercel.app";
const FILMS_LIMIT = "50";
const PEOPLE_LIMIT = "250";

function buildURL(endpoint: string, limit: string): string {
    return `${BASE_URL}${endpoint}?limit=${encodeURIComponent(limit)}`;
}

// Count the characters of each film: film id -> number of people
function countCharacters(people: Person[]): Map<string, number> {
    const counts = new Map<string, number>();
    people.forEach(person => {
        person.films.forEach(filmUrl => {
            const filmId = filmUrl.split("/").pop() ?? "";
            counts.set(filmId, (counts.get(filmId) ?? 0) + 1);
        });
    });
    return counts;
}

function filterFilms(films: Film[], query: string): Film[] {
    const q = query.toLowerCase();
    return films.filter(film =>
        film.title.toLowerCase().includes(q) ||
        film.director.toLowerCase().includes(q)
    );
}

async function search(): Promise<void> {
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
            getJSON<FilmResponse>(buildURL("/films", FILMS_LIMIT)),
            getJSON<PeopleResponse>(buildURL("/people", PEOPLE_LIMIT)),
        ]);
        const films: Film[] = filterFilms(filmData, query);
        render(films, countCharacters(peopleData));

        localStorage.setItem("lastQuery", query);
    } catch (err: unknown) {
        shownFilms = [];
        const msg = err instanceof Error ? err.message : "Unknown error";
        setStatus(`Load failed: ${msg}`);
    } finally {
        searchBtn.disabled = false;
    }
}

searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    search();
});

// Bonus: CSV export with the Blob API

// Wrap a value in quotes and double any quotes inside it (CSV escaping)
function csvField(value: string | number): string {
    return `"${String(value).replace(/"/g, '""')}"`;
}

function exportCSV(): void {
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
