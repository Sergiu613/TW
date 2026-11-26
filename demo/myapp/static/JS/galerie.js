"use strict";
// Array cu imaginile din folderul /static/MEDIA
const images = [
    "/static/MEDIA/login-bg.jpg",
    "/static/MEDIA/logo.png",
];
// Obtinem elementul principal din DOM
const mainImage = document.getElementById("carousel-image");
// Verificam daca elementul exista
if (!mainImage)
    throw new Error("Elementul #carousel-image nu a fost gasit in pagina.");
let currentIndex = 0;
function pulseImage(img) {
    img.style.transform = "scale(1.08)";
    setTimeout(() => {
        img.style.transform = "scale(1)";
    }, 500);
}
// Functie care schimba imaginea mare
function showNextImage() {
    if (images.length === 0 || !mainImage)
        return;
    currentIndex = (currentIndex + 1) % images.length;
    mainImage.src = images[currentIndex];
    pulseImage(mainImage);
}
if (images.length > 0) {
    mainImage.src = images[currentIndex];
    // Slider automat la 3 secunde
    setInterval(showNextImage, 3000);
}
else {
    mainImage.alt = "Nu exista imagini in galerie";
}
