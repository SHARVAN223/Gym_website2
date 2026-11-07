import axios from "axios";

const api = axios.create({
  baseURL: "http://127.0.0.1:8000/api/",
});

// ये URL public हैं, इनके साथ token नहीं भेजेंगे
// (expired token public पेज भी तोड़ सकता है)
const PUBLIC_URLS = [
  "login/",
  "register/",
  "membership/",
  "programs/",
  "trainers/",
  "gallery/",
  "testimonials/",
  "contact/",
];

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access");
  const isPublic = PUBLIC_URLS.includes(config.url);

  if (token && !isPublic) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;