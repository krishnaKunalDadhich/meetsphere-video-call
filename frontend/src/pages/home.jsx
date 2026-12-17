import React, { useContext, useEffect, useState } from "react";
import withAuth from "../utils/withAuth";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import RestoreIcon from "@mui/icons-material/Restore";
import VideoCallIcon from "@mui/icons-material/VideoCall";
import LogoutIcon from "@mui/icons-material/Logout";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import { AuthContext } from "../contexts/AuthContext";

const generateMeetingCode = (length = 7) => {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

function HomeComponent() {
  const navigate = useNavigate();
  const location = useLocation();
  const [meetingCode, setMeetingCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [loginToastOpen, setLoginToastOpen] = useState(false);

  const { userData, addToUserHistory, handleLogout } = useContext(AuthContext);

  const displayName =
    userData?.name?.trim() || userData?.username?.trim() || "Member";

  useEffect(() => {
    if (location.state?.justLoggedIn) {
      setLoginToastOpen(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);

  const recordHistorySafely = async (code) => {
    try {
      await addToUserHistory(code);
    } catch (err) {
      console.error("Failed to add meeting to history:", err);
    }
  };

  const handleCreateNewMeeting = async () => {
    setErrorMsg("");
    setIsStarting(true);
    const newCode = generateMeetingCode(7);
    await recordHistorySafely(newCode);
    setIsStarting(false);
    navigate(`/${newCode}`);
  };

  const handleJoinVideoCall = async (e) => {
    e?.preventDefault();
    const trimmedCode = meetingCode.trim();

    if (!trimmedCode) {
      setErrorMsg("Please enter a meeting code or click New Meeting.");
      return;
    }

    setErrorMsg("");
    setIsStarting(true);
    await recordHistorySafely(trimmedCode);
    setIsStarting(false);
    navigate(`/${trimmedCode}`);
  };

  const onLogoutClick = () => {
    if (handleLogout) {
      handleLogout();
    } else {
      localStorage.removeItem("token");
      localStorage.removeItem("meetsphere_user");
      navigate("/auth");
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "#0a0c16",
        color: "#ffffff",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Floating Navbar matching LandingPage */}
      <Box
        component="header"
        sx={{
          px: { xs: 2.5, md: 6 },
          pt: 2,
          width: "100%",
        }}
      >
        <Box
          component="nav"
          sx={{
            maxWidth: "1200px",
            mx: "auto",
            px: { xs: 2.5, sm: 3.5 },
            py: 1.35,
            borderRadius: "14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            backgroundColor: "rgba(17, 20, 36, 0.88)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            boxShadow: "0 12px 30px rgba(0, 0, 0, 0.35)",
            backdropFilter: "blur(10px)",
          }}
        >
          <Typography
            variant="h5"
            sx={{
              fontWeight: 700,
              color: "#ffffff",
              letterSpacing: "0.01em",
              "& span": { color: "#ff9839" },
            }}
          >
            Meet<span>Sphere</span>
          </Typography>

          <Stack direction="row" spacing={1.25} alignItems="center">
            <Chip
              icon={
                <PersonOutlineIcon
                  sx={{ color: "#ff9839 !important", fontSize: 18 }}
                />
              }
              label={`Hi, ${displayName}`}
              size="small"
              sx={{
                display: { xs: "none", sm: "inline-flex" },
                height: 32,
                px: 0.5,
                fontWeight: 600,
                color: "#ffffff",
                backgroundColor: "rgba(255, 152, 57, 0.12)",
                border: "1px solid rgba(255, 152, 57, 0.35)",
              }}
            />

            <Button
              startIcon={<RestoreIcon fontSize="small" />}
              onClick={() => navigate("/history")}
              sx={{
                color: "#ffffff",
                textTransform: "none",
                fontWeight: 500,
                border: "1px solid rgba(255, 255, 255, 0.16)",
                backgroundColor: "rgba(255, 255, 255, 0.03)",
                borderRadius: "8px",
                px: 2,
                py: 0.75,
                "&:hover": {
                  borderColor: "#ff9839",
                  color: "#ff9839",
                  backgroundColor: "rgba(255, 152, 57, 0.08)",
                },
              }}
            >
              History
            </Button>

            <Button
              startIcon={<LogoutIcon fontSize="small" />}
              onClick={onLogoutClick}
              sx={{
                color: "#ffffff",
                backgroundColor: "#d97500",
                textTransform: "none",
                fontWeight: 600,
                borderRadius: "8px",
                px: 2,
                py: 0.75,
                "&:hover": {
                  backgroundColor: "#ff9839",
                },
              }}
            >
              Logout
            </Button>
          </Stack>
        </Box>
      </Box>

      {/* Main Hero-style Workspace matching LandingPage */}
      <Box
        sx={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1.1fr 0.9fr" },
          gap: { xs: 4, md: 6 },
          alignItems: "center",
          px: { xs: 2.5, md: 6 },
          py: { xs: 4, md: 5 },
          maxWidth: "1200px",
          width: "100%",
          mx: "auto",
        }}
      >
        <Box>
          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            sx={{
              display: { xs: "inline-flex", sm: "none" },
              mb: 1.5,
              px: 1.25,
              py: 0.4,
              borderRadius: "999px",
              backgroundColor: "rgba(255, 152, 57, 0.12)",
              border: "1px solid rgba(255, 152, 57, 0.35)",
            }}
          >
            <PersonOutlineIcon sx={{ color: "#ff9839", fontSize: 16 }} />
            <Typography
              variant="caption"
              sx={{ color: "#ffffff", fontWeight: 600 }}
            >
              Hi, {displayName}
            </Typography>
          </Stack>

          <Typography
            variant="h3"
            component="h1"
            sx={{
              fontWeight: 700,
              lineHeight: 1.2,
              mb: 1.5,
              fontSize: { xs: "2rem", sm: "2.6rem" },
              color: "#ffffff",
            }}
          >
            <Box component="span" sx={{ color: "#ff9839" }}>
              Connect
            </Box>{" "}
            with your loved ones
          </Typography>

          <Typography
            variant="body1"
            sx={{
              mb: 3.5,
              color: "rgba(255, 255, 255, 0.72)",
              fontSize: "1.02rem",
            }}
          >
            Cover a distance by MeetSphere — start a new room or join with a
            code.
          </Typography>

          <Stack spacing={2} sx={{ maxWidth: "460px" }}>
            <Button
              variant="contained"
              startIcon={<VideoCallIcon />}
              disabled={isStarting}
              onClick={handleCreateNewMeeting}
              sx={{
                py: 1.3,
                fontWeight: 600,
                textTransform: "none",
                borderRadius: "8px",
                backgroundColor: "#d97500",
                color: "#ffffff",
                "&:hover": {
                  backgroundColor: "#ff9839",
                },
              }}
            >
              New Meeting
            </Button>

            <Box
              component="form"
              onSubmit={handleJoinVideoCall}
              sx={{
                display: "flex",
                gap: 1.25,
                alignItems: "flex-start",
              }}
            >
              <TextField
                fullWidth
                size="small"
                value={meetingCode}
                onChange={(e) => {
                  setMeetingCode(e.target.value);
                  if (errorMsg) setErrorMsg("");
                }}
                label="Meeting Code"
                placeholder="e.g. aljk23"
                variant="outlined"
                error={Boolean(errorMsg)}
                helperText={errorMsg || " "}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    color: "#ffffff",
                    backgroundColor: "#111424",
                    "& fieldset": {
                      borderColor: "rgba(255, 255, 255, 0.16)",
                    },
                    "&:hover fieldset": {
                      borderColor: "#ff9839",
                    },
                    "&.Mui-focused fieldset": {
                      borderColor: "#ff9839",
                    },
                  },
                  "& .MuiInputLabel-root": {
                    color: "rgba(255, 255, 255, 0.65)",
                  },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "#ff9839",
                  },
                  "& .MuiFormHelperText-root": {
                    color: errorMsg ? "#ff7b7b" : "transparent",
                  },
                }}
              />

              <Button
                type="submit"
                variant="outlined"
                disabled={isStarting}
                sx={{
                  py: 0.95,
                  px: 2.5,
                  fontWeight: 600,
                  textTransform: "none",
                  borderRadius: "8px",
                  borderColor: "#ff9839",
                  color: "#ff9839",
                  flexShrink: 0,
                  "&:hover": {
                    backgroundColor: "rgba(255, 152, 57, 0.12)",
                    borderColor: "#ff9839",
                  },
                }}
              >
                Join
              </Button>
            </Box>
          </Stack>
        </Box>

        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Box
            component="img"
            src="/mobile.png"
            alt="MeetSphere preview"
            sx={{
              width: "100%",
              maxWidth: "380px",
              objectFit: "contain",
            }}
          />
        </Box>
      </Box>

      <Snackbar
        open={loginToastOpen}
        autoHideDuration={3000}
        onClose={() => setLoginToastOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setLoginToastOpen(false)}
          severity="success"
          variant="filled"
        >
          Logged in as {displayName}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default withAuth(HomeComponent);