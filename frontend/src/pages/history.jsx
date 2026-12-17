import React, { useContext, useEffect, useState } from "react";
import { AuthContext } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Snackbar,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import HomeIcon from "@mui/icons-material/Home";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import VideocamIcon from "@mui/icons-material/Videocam";
import HistoryIcon from "@mui/icons-material/History";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import AccessTimeIcon from "@mui/icons-material/AccessTime";

export default function History() {
  const { getHistoryOfUser, addToUserHistory, deleteFromUserHistory } =
    useContext(AuthContext);
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const showToast = (message, severity = "info") => {
    setSnackbar({ open: true, message, severity });
  };

  useEffect(() => {
    let isMounted = true;

    const fetchHistory = async () => {
      setLoading(true);
      try {
        const history = await getHistoryOfUser();
        if (isMounted) {
          const list = Array.isArray(history) ? [...history] : [];
          list.sort((a, b) => new Date(b.date) - new Date(a.date));
          setMeetings(list);
        }
      } catch (err) {
        if (isMounted) {
          setMeetings([]);
          showToast(
            err?.response?.data?.message || "Failed to load meeting history",
            "error"
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      isMounted = false;
    };
  }, [getHistoryOfUser]);

  const formatDateTime = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "N/A";

    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();

    const time = date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    return `${day}/${month}/${year} • ${time}`;
  };

  const getRelativeTime = (dateString) => {
    if (!dateString) return "";
    const now = Date.now();
    const diffMs = now - new Date(dateString).getTime();
    if (Number.isNaN(diffMs) || diffMs < 0) return "Just now";

    const minutes = Math.floor(diffMs / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;

    const days = Math.floor(hours / 24);
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;

    return "";
  };

  const handleRejoin = async (code) => {
    if (!code) return;
    try {
      await addToUserHistory(code);
    } catch (err) {
      console.error("Could not update history on rejoin:", err);
    }
    navigate(`/${code}`);
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(`Copied code "${code}"`, "success");
    } catch {
      showToast("Unable to copy code", "warning");
    }
  };

  const handleDelete = async (item) => {
    const id = item._id;
    if (!id) return;

    if (typeof deleteFromUserHistory !== "function") {
      showToast("Delete function is not connected in AuthContext", "warning");
      return;
    }

    setDeletingId(id);
    try {
      await deleteFromUserHistory(id);
      setMeetings((prev) => prev.filter((m) => m._id !== id));
      showToast(`Deleted "${item.meetingCode}" from history`, "success");
    } catch (err) {
      showToast(
        err?.response?.data?.message || "Failed to delete meeting",
        "error"
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "#0a0c16",
        backgroundImage:
          "radial-gradient(circle at top right, rgba(217, 117, 0, 0.14), transparent 45%)",
        color: "#ffffff",
      }}
    >
      {/* Top Bar */}
      <Box
        component="header"
        sx={{
          px: { xs: 2, md: 5 },
          py: 1.75,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
          backgroundColor: "rgba(17, 20, 36, 0.88)",
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <IconButton
            onClick={() => navigate("/home")}
            aria-label="Back to Home"
            sx={{
              color: "#ff9839",
              backgroundColor: "#181c30",
              border: "1px solid rgba(255, 152, 57, 0.35)",
              "&:hover": {
                backgroundColor: "rgba(255, 152, 57, 0.14)",
              },
            }}
          >
            <HomeIcon />
          </IconButton>

          <Box>
            <Typography
              variant="h6"
              sx={{ fontWeight: 700, color: "#ffffff", lineHeight: 1.2 }}
            >
              Meeting History
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "rgba(255, 255, 255, 0.65)" }}
            >
              Recent meetings sorted by latest date and time
            </Typography>
          </Box>
        </Stack>

        <Button
          variant="outlined"
          onClick={() => navigate("/home")}
          sx={{
            borderColor: "rgba(255, 255, 255, 0.18)",
            color: "#ffffff",
            textTransform: "none",
            "&:hover": {
              borderColor: "#ff9839",
              color: "#ff9839",
            },
          }}
        >
          New / Join Call
        </Button>
      </Box>

      {/* Content */}
      <Box
        sx={{
          maxWidth: "1100px",
          mx: "auto",
          px: { xs: 2.5, md: 5 },
          py: 4,
        }}
      >
        {loading ? (
          <Stack
            alignItems="center"
            justifyContent="center"
            spacing={2}
            sx={{ py: 10 }}
          >
            <CircularProgress sx={{ color: "#ff9839" }} />
            <Typography sx={{ color: "rgba(255, 255, 255, 0.7)" }}>
              Loading your meeting history...
            </Typography>
          </Stack>
        ) : meetings.length === 0 ? (
          <Card
            variant="outlined"
            sx={{
              p: 4,
              textAlign: "center",
              borderRadius: "14px",
              backgroundColor: "#111424",
              borderColor: "rgba(255, 255, 255, 0.12)",
            }}
          >
            <HistoryIcon sx={{ fontSize: 42, color: "#ff9839", mb: 1 }} />
            <Typography variant="h6" sx={{ color: "#ffffff", mb: 0.75 }}>
              No meetings found yet
            </Typography>
            <Typography
              variant="body2"
              sx={{ color: "rgba(255, 255, 255, 0.65)", mb: 2.5 }}
            >
              Start or join a meeting from Home and your room codes will appear
              here.
            </Typography>
            <Button
              variant="contained"
              onClick={() => navigate("/home")}
              sx={{
                backgroundColor: "#d97500",
                color: "#ffffff",
                textTransform: "none",
                fontWeight: 600,
                "&:hover": { backgroundColor: "#ff9839" },
              }}
            >
              Go to Home
            </Button>
          </Card>
        ) : (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                md: "repeat(3, 1fr)",
              },
              gap: 2.5,
            }}
          >
            {meetings.map((item, idx) => {
              const isRecent = idx === 0;
              const relativeTime = getRelativeTime(item.date);

              return (
                <Card
                  key={item._id || `${item.meetingCode}-${idx}`}
                  variant="outlined"
                  sx={{
                    borderRadius: "14px",
                    backgroundColor: "#111424",
                    borderColor: isRecent
                      ? "rgba(255, 152, 57, 0.55)"
                      : "rgba(255, 255, 255, 0.12)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    transition: "border-color 0.15s ease, transform 0.15s ease",
                    "&:hover": {
                      borderColor: "rgba(255, 152, 57, 0.75)",
                      transform: "translateY(-2px)",
                    },
                  }}
                >
                  <CardContent>
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      spacing={1}
                      sx={{ mb: 0.5 }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography
                          variant="overline"
                          sx={{
                            color: "#ff9839",
                            fontWeight: 700,
                            letterSpacing: "0.08em",
                          }}
                        >
                          ROOM CODE
                        </Typography>
                        {isRecent && (
                          <Chip
                            label="Recent"
                            size="small"
                            sx={{
                              height: 20,
                              fontSize: "0.68rem",
                              fontWeight: 700,
                              bgcolor: "rgba(255, 152, 57, 0.16)",
                              color: "#ff9839",
                              border: "1px solid rgba(255, 152, 57, 0.4)",
                            }}
                          />
                        )}
                      </Stack>

                      <Tooltip title="Delete from history">
                        <span>
                          <IconButton
                            size="small"
                            disabled={deletingId === item._id}
                            onClick={() => handleDelete(item)}
                            sx={{
                              color: "rgba(255, 123, 123, 0.8)",
                              "&:hover": {
                                color: "#ff5c5c",
                                bgcolor: "rgba(255, 92, 92, 0.12)",
                              },
                            }}
                          >
                            {deletingId === item._id ? (
                              <CircularProgress size={16} color="inherit" />
                            ) : (
                              <DeleteOutlineIcon fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>

                    <Typography
                      variant="h6"
                      sx={{
                        color: "#ffffff",
                        fontWeight: 700,
                        mt: 0.25,
                        mb: 1.25,
                        wordBreak: "break-word",
                      }}
                    >
                      {item.meetingCode}
                    </Typography>

                    <Stack
                      direction="row"
                      spacing={0.75}
                      alignItems="center"
                      sx={{ color: "rgba(255, 255, 255, 0.72)" }}
                    >
                      <AccessTimeIcon sx={{ fontSize: 16, color: "#ff9839" }} />
                      <Typography variant="body2">
                        {formatDateTime(item.date)}
                      </Typography>
                    </Stack>

                    {relativeTime && (
                      <Typography
                        variant="caption"
                        sx={{
                          display: "block",
                          mt: 0.5,
                          color: "rgba(255, 255, 255, 0.5)",
                        }}
                      >
                        {relativeTime}
                      </Typography>
                    )}
                  </CardContent>

                  <CardActions
                    sx={{
                      px: 2,
                      pb: 2,
                      pt: 0,
                      justifyContent: "space-between",
                      gap: 1,
                    }}
                  >
                    <Button
                      size="small"
                      startIcon={<ContentCopyIcon fontSize="small" />}
                      onClick={() => handleCopyCode(item.meetingCode)}
                      sx={{
                        color: "rgba(255, 255, 255, 0.8)",
                        textTransform: "none",
                        "&:hover": {
                          color: "#ff9839",
                          backgroundColor: "rgba(255, 152, 57, 0.08)",
                        },
                      }}
                    >
                      Copy
                    </Button>

                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<VideocamIcon fontSize="small" />}
                      onClick={() => handleRejoin(item.meetingCode)}
                      sx={{
                        backgroundColor: "#d97500",
                        color: "#ffffff",
                        textTransform: "none",
                        fontWeight: 600,
                        "&:hover": { backgroundColor: "#ff9839" },
                      }}
                    >
                      Rejoin
                    </Button>
                  </CardActions>
                </Card>
              );
            })}
          </Box>
        )}
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}