import axios from "axios";

const BASE_URL = "http://127.0.0.1:8000/api/";

const api = axios.create({
  baseURL: BASE_URL,
});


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


let refreshPromise = null;

const refreshAccessToken = () => {
  const refresh = localStorage.getItem("refresh");

  if (!refresh) {
    return Promise.reject(new Error("No refresh token"));
  }

  if (!refreshPromise) {
    
    refreshPromise = axios
      .post(`${BASE_URL}token/refresh/`, { refresh })
      .then((res) => {
        localStorage.setItem("access", res.data.access);

        if (res.data.refresh) {
          localStorage.setItem("refresh", res.data.refresh);
        }

        return res.data.access;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};


api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      PUBLIC_URLS.includes(original.url)
    ) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      const newAccess = await refreshAccessToken();
      original.headers.Authorization = `Bearer ${newAccess}`;
      return api(original);
    } catch (refreshError) {
      localStorage.removeItem("access");
      localStorage.removeItem("refresh");
      return Promise.reject(error);
    }
  }
);

export default api;