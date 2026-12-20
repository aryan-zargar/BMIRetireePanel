// src/settings/settings.js
import axios from "axios";

const getBaseURI = () => {
  return import.meta.env.VITE_API_URL || "/retirees";
};

export const baseURI = "";

export const getAxiosInstance = () => {
  const instance = axios.create({
    baseURL: getBaseURI(),
    timeout: 30000,
    headers: {
      "Content-Type": "application/json",
    },
  });

  instance.interceptors.request.use(
    (config) => {
      const token = sessionStorage.getItem("temp_auth_token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response && error.response.status === 401) {
        sessionStorage.clear();
        window.location.href = "/";
      }
      return Promise.reject(error);
    }
  );

  return instance;
};
