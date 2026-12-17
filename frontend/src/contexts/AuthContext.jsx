import axios from "axios";
import httpStatus from "http-status";
import { createContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";

export const AuthContext = createContext(null);

const client = axios.create({
  baseURL: `${server}/api/v1/users`,
});

const getSavedUser = () => {
  try {
    const raw = localStorage.getItem("meetsphere_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [userData, setUserData] = useState(() => getSavedUser());
  const navigate = useNavigate();

  const handleRegister = async (name, username, password) => {
    try {
      const request = await client.post("/register", {
        name,
        username,
        password,
      });

      if (request.status === httpStatus.CREATED) {
        return request.data.message;
      }
    } catch (err) {
      throw err;
    }
  };

  const handleLogin = async (username, password) => {
    try {
      const request = await client.post("/login", {
        username,
        password,
      });

      if (request.status === httpStatus.OK && request.data?.token) {
        localStorage.setItem("token", request.data.token);
        const loggedInUser = request.data.user || { username };
        localStorage.setItem("meetsphere_user", JSON.stringify(loggedInUser));
        setUserData(loggedInUser);
        navigate("/home", { state: { justLoggedIn: true } });
      }
    } catch (err) {
      throw err;
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("meetsphere_user");
    setUserData(null);
    navigate("/auth");
  };

  const getHistoryOfUser = async () => {
    try {
      const token = localStorage.getItem("token");
      const request = await client.get("/get_all_activity", {
        params: { token },
      });
      return request.data;
    } catch (err) {
      throw err;
    }
  };

  const addToUserHistory = async (meetingCode) => {
    try {
      const token = localStorage.getItem("token");
      const request = await client.post("/add_to_activity", {
        token,
        meeting_code: meetingCode,
      });
      return request;
    } catch (err) {
      throw err;
    }
  };

  const deleteFromUserHistory = async (meetingId) => {
    try {
      const token = localStorage.getItem("token");
      const request = await client.delete("/delete_activity", {
        data: {
          token,
          meeting_id: meetingId,
        },
      });
      return request;
    } catch (err) {
      throw err;
    }
  };

  const value = {
    userData,
    setUserData,
    handleRegister,
    handleLogin,
    handleLogout,
    getHistoryOfUser,
    addToUserHistory,
    deleteFromUserHistory,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};