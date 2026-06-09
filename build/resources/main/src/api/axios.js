import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const axiosInstance = axios.create({
    baseURL: apiBaseUrl,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    },
});

export function setAuthHeader(token) {
    if (token) {
        axiosInstance.defaults.headers.common.Authorization = `Bearer ${token}`;
    }
}

export function clearAuthHeader() {
    delete axiosInstance.defaults.headers.common.Authorization;
}

export default axiosInstance;
