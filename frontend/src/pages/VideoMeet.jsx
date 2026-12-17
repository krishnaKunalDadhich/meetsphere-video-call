import React, { useEffect, useRef, useState, useContext, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import io from "socket.io-client";
import {
  Badge,
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import CallEndIcon from "@mui/icons-material/CallEnd";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import styles from "../styles/videoComponent.module.css";
import server from "../environment";
import { AuthContext } from "../contexts/AuthContext";

const server_url = server;

var connections = {};

const peerConfigConnections = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

const generateRoomCode = (length = 7) => {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

const extractCodeFromPath = () => {
  const parts = window.location.pathname.split("/").filter(Boolean);
  if (parts.length === 0) return "";
  const last = parts[parts.length - 1];
  if (["home", "history", "auth", "guest"].includes(last.toLowerCase())) {
    return "";
  }
  return last;
};

const meetTheme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: "#D97500",
      light: "#FF9839",
      dark: "#B86200",
    },
    background: {
      default: "#0a0c16",
      paper: "#111424",
    },
  },
  typography: {
    fontFamily:
      'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  components: {
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: "#181c30",
          borderRadius: 8,
          "& fieldset": {
            borderColor: "rgba(255, 255, 255, 0.16)",
          },
          "&:hover fieldset": {
            borderColor: "rgba(255, 152, 57, 0.55)",
          },
          "&.Mui-focused fieldset": {
            borderColor: "#FF9839",
          },
        },
      },
    },
  },
});

export default function VideoMeetComponent() {
  const navigate = useNavigate();
  const authContext = useContext(AuthContext);
  const addToUserHistory = authContext?.addToUserHistory;

  const socketRef = useRef();
  const socketIdRef = useRef();
  const localVideoref = useRef();
  const videoRef = useRef([]);
  const chatEndRef = useRef(null);
  const peerMetaRef = useRef({});
  const audioMonitorsRef = useRef({});
  const usernameRef = useRef("");
  const mediaStateRef = useRef({ video: true, audio: true });
  const isScreenSharingRef = useRef(false);

  const [videoAvailable, setVideoAvailable] = useState(false);
  const [audioAvailable, setAudioAvailable] = useState(false);
  const [video, setVideo] = useState(true);
  const [audio, setAudio] = useState(true);
  const [screen, setScreen] = useState(false);
  const [showModal, setModal] = useState(false);
  const [screenAvailable, setScreenAvailable] = useState(false);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [newMessages, setNewMessages] = useState(0);
  const [askForUsername, setAskForUsername] = useState(true);
  const [username, setUsername] = useState("");
  const [roomCode, setRoomCode] = useState(() => extractCodeFromPath());
  const [roomError, setRoomError] = useState("");
  const [videos, setVideos] = useState([]);
  const [copied, setCopied] = useState(false);
  const [speakingIds, setSpeakingIds] = useState({});
  const [remoteMediaState, setRemoteMediaState] = useState({});

  const isGuestUser = !localStorage.getItem("token");

  const pathParts = window.location.pathname.split("/").filter(Boolean);
  const activeRoomCode =
    roomCode.trim() ||
    (pathParts.length > 0 ? pathParts[pathParts.length - 1] : "");

  const broadcastPeerMeta = useCallback((targetId = null) => {
    if (!socketRef.current) return;
    const payload = {
      meta: {
        name: usernameRef.current || "Guest",
        video: mediaStateRef.current.video,
        audio: mediaStateRef.current.audio,
      },
    };
    if (targetId) {
      socketRef.current.emit("signal", targetId, JSON.stringify(payload));
    } else {
      for (const id in connections) {
        if (id === socketIdRef.current) continue;
        socketRef.current.emit("signal", id, JSON.stringify(payload));
      }
    }
  }, []);

  useEffect(() => {
    usernameRef.current = username.trim() || "Guest";
  }, [username]);

  useEffect(() => {
    mediaStateRef.current = { video: Boolean(video), audio: Boolean(audio) };
    if (!askForUsername && socketRef.current) {
      broadcastPeerMeta();
    }
  }, [video, audio, askForUsername, broadcastPeerMeta]);

  const setSpeakingForId = (id, isSpeaking) => {
    setSpeakingIds((prev) => {
      if (prev[id] === isSpeaking) return prev;
      return { ...prev, [id]: isSpeaking };
    });
  };

  const stopAudioMonitor = (id) => {
    const monitor = audioMonitorsRef.current[id];
    if (monitor) {
      if (monitor.intervalId) clearInterval(monitor.intervalId);
      try {
        monitor.source?.disconnect();
        monitor.ctx?.close();
      } catch (e) {}
      delete audioMonitorsRef.current[id];
    }
    setSpeakingForId(id, false);
  };

  const attachAudioMonitor = (id, stream, isAudioEnabledCheck) => {
    stopAudioMonitor(id);
    const audioTracks = stream?.getAudioTracks() || [];
    if (audioTracks.length === 0) return;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const intervalId = setInterval(() => {
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        const enabled =
          typeof isAudioEnabledCheck === "function"
            ? isAudioEnabledCheck()
            : audioTracks.some((t) => t.enabled);

        setSpeakingForId(id, enabled && avg > 18);
      }, 180);

      audioMonitorsRef.current[id] = { ctx, source, intervalId };
    } catch (e) {}
  };

  const silence = () => {
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const dst = oscillator.connect(ctx.createMediaStreamDestination());
    oscillator.start();
    ctx.resume();
    return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false });
  };

  const black = ({ width = 640, height = 480 } = {}) => {
    const canvas = Object.assign(document.createElement("canvas"), {
      width,
      height,
    });
    canvas.getContext("2d").fillRect(0, 0, width, height);
    const stream = canvas.captureStream();
    return Object.assign(stream.getVideoTracks()[0], { enabled: false });
  };

  const getPermissions = async () => {
    let hasVideo = false;
    let hasAudio = false;

    try {
      const videoPermission = await navigator.mediaDevices.getUserMedia({
        video: true,
      });
      if (videoPermission) {
        hasVideo = true;
        setVideoAvailable(true);
        setVideo(true);
      }
    } catch (error) {
      setVideoAvailable(false);
      setVideo(false);
    }

    try {
      const audioPermission = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      if (audioPermission) {
        hasAudio = true;
        setAudioAvailable(true);
        setAudio(true);
      }
    } catch (error) {
      setAudioAvailable(false);
      setAudio(false);
    }

    setScreenAvailable(Boolean(navigator.mediaDevices?.getDisplayMedia));

    try {
      if (hasVideo || hasAudio) {
        const userMediaStream = await navigator.mediaDevices.getUserMedia({
          video: hasVideo,
          audio: hasAudio,
        });
        window.localStream = userMediaStream;
        if (localVideoref.current) {
          localVideoref.current.srcObject = userMediaStream;
        }
        attachAudioMonitor(
          "local",
          userMediaStream,
          () => mediaStateRef.current.audio
        );
      } else {
        const fallbackStream = new MediaStream([black(), silence()]);
        window.localStream = fallbackStream;
        if (localVideoref.current) {
          localVideoref.current.srcObject = fallbackStream;
        }
      }
    } catch (error) {
      console.log("Media stream error:", error);
    }
  };

  useEffect(() => {
    getPermissions();

    return () => {
      try {
        window.localStream?.getTracks().forEach((track) => track.stop());
      } catch (e) {}

      for (const id in audioMonitorsRef.current) {
        stopAudioMonitor(id);
      }

      for (const id in connections) {
        try {
          connections[id].close();
        } catch (e) {}
        delete connections[id];
      }

      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  useEffect(() => {
    if (!askForUsername && localVideoref.current && window.localStream) {
      localVideoref.current.srcObject = window.localStream;
    }
  }, [askForUsername]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, showModal]);

  const sendStreamToPeers = (stream) => {
    for (const id in connections) {
      if (id === socketIdRef.current) continue;
      try {
        connections[id].addStream(stream);
        connections[id]
          .createOffer()
          .then((description) => {
            connections[id]
              .setLocalDescription(description)
              .then(() => {
                socketRef.current?.emit(
                  "signal",
                  id,
                  JSON.stringify({ sdp: connections[id].localDescription })
                );
              })
              .catch((e) => console.log(e));
          })
          .catch((e) => console.log(e));
      } catch (e) {
        console.log(e);
      }
    }
  };

  const restoreCameraStream = async () => {
    isScreenSharingRef.current = false;
    try {
      if (
        (mediaStateRef.current.video && videoAvailable) ||
        (mediaStateRef.current.audio && audioAvailable)
      ) {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: mediaStateRef.current.video && videoAvailable,
          audio: mediaStateRef.current.audio && audioAvailable,
        });
        window.localStream = camStream;
        if (localVideoref.current) {
          localVideoref.current.srcObject = camStream;
        }
        attachAudioMonitor("local", camStream, () => mediaStateRef.current.audio);
        sendStreamToPeers(window.localStream);
        return;
      }
    } catch (e) {
      console.log(e);
    }

    const fallback = new MediaStream([black(), silence()]);
    window.localStream = fallback;
    if (localVideoref.current) {
      localVideoref.current.srcObject = fallback;
    }
    stopAudioMonitor("local");
    sendStreamToPeers(window.localStream);
  };

  const getDislayMediaSuccess = (stream) => {
    isScreenSharingRef.current = true;
    try {
      window.localStream?.getTracks().forEach((track) => track.stop());
    } catch (e) {}

    window.localStream = stream;
    if (localVideoref.current) {
      localVideoref.current.srcObject = stream;
    }
    attachAudioMonitor("local", stream, () => mediaStateRef.current.audio);

    sendStreamToPeers(window.localStream);

    stream.getTracks().forEach((track) => {
      track.onended = () => {
        setScreen(false);
        restoreCameraStream();
      };
    });
  };

  const handleScreen = async () => {
    if (!screen) {
      if (!navigator.mediaDevices?.getDisplayMedia) return;
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        setScreen(true);
        getDislayMediaSuccess(displayStream);
      } catch {
        setScreen(false);
      }
    } else {
      setScreen(false);
      if (isScreenSharingRef.current) {
        try {
          window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (e) {}
        await restoreCameraStream();
      }
    }
  };

  const createPeerConnection = (socketListId) => {
    if (connections[socketListId]) return connections[socketListId];

    const pc = new RTCPeerConnection(peerConfigConnections);
    connections[socketListId] = pc;

    pc.onicecandidate = function (event) {
      if (event.candidate != null) {
        socketRef.current?.emit(
          "signal",
          socketListId,
          JSON.stringify({ ice: event.candidate })
        );
      }
    };

    pc.onaddstream = (event) => {
      const peerName = peerMetaRef.current[socketListId]?.name || "Participant";
      attachAudioMonitor(socketListId, event.stream, () => {
        const meta = peerMetaRef.current[socketListId];
        return meta ? meta.audio !== false : true;
      });

      const videoExists = videoRef.current.find(
        (v) => v.socketId === socketListId
      );

      if (videoExists) {
        setVideos((prevVideos) => {
          const updatedVideos = prevVideos.map((v) =>
            v.socketId === socketListId
              ? { ...v, stream: event.stream, username: peerName }
              : v
          );
          videoRef.current = updatedVideos;
          return updatedVideos;
        });
      } else {
        const newVideo = {
          socketId: socketListId,
          username: peerName,
          stream: event.stream,
          autoplay: true,
          playsinline: true,
        };

        setVideos((prevVideos) => {
          const updatedVideos = [...prevVideos, newVideo];
          videoRef.current = updatedVideos;
          return updatedVideos;
        });
      }
    };

    if (window.localStream) {
      try {
        pc.addStream(window.localStream);
      } catch (e) {}
    }

    return pc;
  };

  const gotMessageFromServer = (fromId, message) => {
    if (fromId === socketIdRef.current) return;
    const signal = JSON.parse(message);
    const pc = createPeerConnection(fromId);

    if (signal.meta) {
      peerMetaRef.current[fromId] = {
        ...peerMetaRef.current[fromId],
        ...signal.meta,
      };
      if (signal.meta.name) {
        setVideos((prevVideos) => {
          const updated = prevVideos.map((v) =>
            v.socketId === fromId ? { ...v, username: signal.meta.name } : v
          );
          videoRef.current = updated;
          return updated;
        });
      }
      if (
        typeof signal.meta.audio === "boolean" ||
        typeof signal.meta.video === "boolean"
      ) {
        setRemoteMediaState((prev) => ({
          ...prev,
          [fromId]: {
            audio: signal.meta.audio ?? prev[fromId]?.audio ?? true,
            video: signal.meta.video ?? prev[fromId]?.video ?? true,
          },
        }));
      }
    }

    if (signal.sdp) {
      pc.setRemoteDescription(new RTCSessionDescription(signal.sdp))
        .then(() => {
          if (signal.sdp.type === "offer") {
            pc.createAnswer()
              .then((description) => {
                pc.setLocalDescription(description)
                  .then(() => {
                    socketRef.current?.emit(
                      "signal",
                      fromId,
                      JSON.stringify({ sdp: pc.localDescription })
                    );
                  })
                  .catch((e) => console.log(e));
              })
              .catch((e) => console.log(e));
          }
        })
        .catch((e) => console.log(e));
    }

    if (signal.ice) {
      pc.addIceCandidate(new RTCIceCandidate(signal.ice)).catch((e) =>
        console.log(e)
      );
    }
  };

  const addMessage = (data, sender, socketIdSender) => {
    const cleanSender = sender || "Guest";
    if (socketIdSender && socketIdSender !== socketIdRef.current && sender) {
      peerMetaRef.current[socketIdSender] = {
        ...peerMetaRef.current[socketIdSender],
        name: cleanSender,
      };
      setVideos((prevVideos) => {
        const updated = prevVideos.map((v) =>
          v.socketId === socketIdSender ? { ...v, username: cleanSender } : v
        );
        videoRef.current = updated;
        return updated;
      });
    }

    setMessages((prevMessages) => [
      ...prevMessages,
      { sender: cleanSender, data },
    ]);
    if (socketIdSender !== socketIdRef.current) {
      setNewMessages((prev) => prev + 1);
    }
  };

  const connectToSocketServer = () => {
    if (socketRef.current) {
      socketRef.current.disconnect();
    }

    socketRef.current = io.connect(server_url, {
      secure: server_url.startsWith("https"),
    });

    socketRef.current.on("signal", gotMessageFromServer);

    socketRef.current.on("connect", () => {
      socketIdRef.current = socketRef.current.id;
      socketRef.current.emit("join-call", window.location.href);

      socketRef.current.off("chat-message");
      socketRef.current.on("chat-message", addMessage);

      socketRef.current.off("user-left");
      socketRef.current.on("user-left", (id) => {
        stopAudioMonitor(id);
        delete peerMetaRef.current[id];
        if (connections[id]) {
          try {
            connections[id].close();
          } catch (e) {}
          delete connections[id];
        }
        setVideos((prevVideos) => {
          const filtered = prevVideos.filter((v) => v.socketId !== id);
          videoRef.current = filtered;
          return filtered;
        });
      });

      socketRef.current.off("user-joined");
      socketRef.current.on("user-joined", (id, clients) => {
        clients.forEach((socketListId) => {
          createPeerConnection(socketListId);
        });

        broadcastPeerMeta();

        if (id === socketIdRef.current) {
          sendStreamToPeers(window.localStream);
        }
      });
    });
  };

  const handleVideo = () => {
    const nextVideo = !video;
    setVideo(nextVideo);
    const videoTracks = window.localStream?.getVideoTracks() || [];
    if (videoTracks.length > 0) {
      videoTracks.forEach((t) => {
        t.enabled = nextVideo;
      });
    } else if (nextVideo && videoAvailable) {
      restoreCameraStream();
    }
  };

  const handleAudio = () => {
    const nextAudio = !audio;
    setAudio(nextAudio);
    const audioTracks = window.localStream?.getAudioTracks() || [];
    if (audioTracks.length > 0) {
      audioTracks.forEach((t) => {
        t.enabled = nextAudio;
      });
    } else if (nextAudio && audioAvailable) {
      restoreCameraStream();
    }
  };

  const handleCopyLink = async () => {
    const inviteUrl = window.location.href;
    const code = activeRoomCode;
    const hostName = username.trim() || (isGuestUser ? "Guest" : "");

    const inviteText = [
      "Join my MeetSphere video call",
      hostName ? `Host: ${hostName}` : null,
      code ? `Room Code: ${code}` : null,
      `Link: ${inviteUrl}`,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(inviteText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.log("Copy failed:", e);
    }
  };

  const handleEndCall = () => {
    try {
      window.localStream?.getTracks().forEach((track) => track.stop());
    } catch (e) {}
    for (const id in audioMonitorsRef.current) {
      stopAudioMonitor(id);
    }
    for (const id in connections) {
      try {
        connections[id].close();
      } catch (e) {}
      delete connections[id];
    }
    socketRef.current?.disconnect();
    navigate("/home");
  };

  const toggleChat = () => {
    setModal((prev) => {
      const next = !prev;
      if (next) setNewMessages(0);
      return next;
    });
  };

  const sendMessage = () => {
    if (!message.trim() || !socketRef.current) return;
    socketRef.current.emit(
      "chat-message",
      message.trim(),
      usernameRef.current || "Guest"
    );
    setMessage("");
  };

  const handleGenerateCode = () => {
    const freshCode = generateRoomCode(7);
    setRoomCode(freshCode);
    setRoomError("");
  };

  const connect = async () => {
    const cleanCode = roomCode.trim();
    if (!cleanCode) {
      setRoomError("Enter a room code or click Generate to create one.");
      return;
    }

    const finalName = username.trim() || (isGuestUser ? "Guest" : "User");
    setUsername(finalName);
    usernameRef.current = finalName;

    setRoomError("");
    const targetPath = `/${cleanCode}`;
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, "", targetPath);
    }

    setAskForUsername(false);

    const token = localStorage.getItem("token");
    if (token && typeof addToUserHistory === "function") {
      try {
        await addToUserHistory(cleanCode);
      } catch (e) {
        console.log("History save skipped:", e?.message || e);
      }
    }

    connectToSocketServer();
  };

  const selfLabel = username.trim()
    ? `${username.trim()} (You)`
    : isGuestUser
      ? "Guest (You)"
      : "You";

  return (
    <ThemeProvider theme={meetTheme}>
      <Box className={styles.pageWrapper}>
        {askForUsername ? (
          <Box className={styles.lobbyContainer}>
            <Paper elevation={0} className={styles.lobbyCard}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ mb: 0.5 }}
              >
                <Typography variant="overline" className={styles.brandTag}>
                  MeetSphere
                </Typography>
                {isGuestUser && (
                  <Chip
                    label="Guest Mode"
                    size="small"
                    sx={{
                      bgcolor: "rgba(255, 152, 57, 0.14)",
                      color: "#FF9839",
                      border: "1px solid rgba(255, 152, 57, 0.35)",
                      fontWeight: 600,
                    }}
                  />
                )}
              </Stack>

              <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
                {isGuestUser ? "Join as a Guest" : "Enter the Lobby"}
              </Typography>

              <Box className={styles.lobbyPreviewBox}>
                <video
                  ref={localVideoref}
                  autoPlay
                  muted
                  playsInline
                  className={styles.lobbyPreviewVideo}
                />
                <Box className={styles.lobbyMediaToggles}>
                  <IconButton
                    size="small"
                    onClick={handleVideo}
                    className={`${styles.controlBtn} ${!video ? styles.controlOff : ""}`}
                    title={video ? "Turn camera off" : "Turn camera on"}
                  >
                    {video ? (
                      <VideocamIcon fontSize="small" />
                    ) : (
                      <VideocamOffIcon fontSize="small" />
                    )}
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={handleAudio}
                    className={`${styles.controlBtn} ${!audio ? styles.controlOff : ""}`}
                    title={audio ? "Mute microphone" : "Unmute microphone"}
                  >
                    {audio ? (
                      <MicIcon fontSize="small" />
                    ) : (
                      <MicOffIcon fontSize="small" />
                    )}
                  </IconButton>
                </Box>
              </Box>

              <Stack spacing={1.5}>
                <TextField
                  fullWidth
                  size="small"
                  label="Display Name"
                  placeholder={isGuestUser ? "Guest" : "Your name"}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") connect();
                  }}
                />

                <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Meeting / Room Code"
                    placeholder="e.g. ms7x9k2"
                    value={roomCode}
                    error={Boolean(roomError)}
                    helperText={roomError || " "}
                    onChange={(e) => {
                      setRoomCode(e.target.value);
                      if (roomError) setRoomError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") connect();
                    }}
                  />
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<AutoAwesomeIcon fontSize="small" />}
                    onClick={handleGenerateCode}
                    sx={{
                      py: 0.9,
                      px: 1.5,
                      textTransform: "none",
                      fontWeight: 600,
                      borderColor: "rgba(255, 152, 57, 0.5)",
                      color: "#FF9839",
                      flexShrink: 0,
                      "&:hover": {
                        borderColor: "#FF9839",
                        bgcolor: "rgba(255, 152, 57, 0.1)",
                      },
                    }}
                  >
                    Generate
                  </Button>
                </Box>

                {isGuestUser && (
                  <Typography
                    variant="caption"
                    sx={{ color: "rgba(255, 255, 255, 0.6)" }}
                  >
                    As a guest, you can join or create a room right away. Meeting
                    history is saved when signed in.
                  </Typography>
                )}

                <Button
                  fullWidth
                  variant="contained"
                  onClick={connect}
                  sx={{
                    py: 1.1,
                    fontWeight: 600,
                    textTransform: "none",
                    borderRadius: 2,
                    bgcolor: "#D97500",
                    "&:hover": { bgcolor: "#c46800" },
                  }}
                >
                  {isGuestUser ? "Join Meeting as Guest" : "Connect"}
                </Button>
              </Stack>
            </Paper>
          </Box>
        ) : (
          <Box className={styles.meetVideoContainer}>
            {/* Top-left Room Code Pill */}
            {activeRoomCode && (
              <Box
                sx={{
                  position: "fixed",
                  top: 16,
                  left: 16,
                  zIndex: 20,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 1,
                  px: 1.5,
                  py: 0.65,
                  borderRadius: "10px",
                  backgroundColor: "rgba(17, 20, 36, 0.9)",
                  border: "1px solid rgba(255, 152, 57, 0.35)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    color: "rgba(255, 255, 255, 0.65)",
                    fontWeight: 600,
                    letterSpacing: "0.04em",
                  }}
                >
                  ROOM CODE
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    color: "#FF9839",
                    fontWeight: 700,
                    letterSpacing: "0.03em",
                  }}
                >
                  {activeRoomCode}
                </Typography>
                <IconButton
                  size="small"
                  onClick={handleCopyLink}
                  title={copied ? "Invite copied" : "Copy room invite"}
                  sx={{
                    p: 0.35,
                    color: copied ? "#FF9839" : "rgba(255, 255, 255, 0.8)",
                  }}
                >
                  {copied ? (
                    <CheckIcon sx={{ fontSize: 15 }} />
                  ) : (
                    <ContentCopyIcon sx={{ fontSize: 15 }} />
                  )}
                </IconButton>
              </Box>
            )}

            <Box className={styles.conferenceView}>
              {videos.length > 0 ? (
                videos.map((v) => {
                  const isSpeaking = Boolean(speakingIds[v.socketId]);
                  const isMicOn = remoteMediaState[v.socketId]?.audio !== false;
                  const participantName = v.username || "Participant";

                  return (
                    <Box
                      key={v.socketId}
                      className={`${styles.remoteVideoTile} ${
                        isSpeaking ? styles.speakingTile : ""
                      }`}
                    >
                      <video
                        data-socket={v.socketId}
                        ref={(ref) => {
                          if (ref && v.stream) {
                            ref.srcObject = v.stream;
                          }
                        }}
                        autoPlay
                        playsInline
                      />

                      <Box className={styles.participantOverlay}>
                        <span className={styles.participantName}>
                          {participantName}
                        </span>
                        <span className={styles.participantStatus}>
                          {isSpeaking && (
                            <span className={styles.speakingTag}>Speaking</span>
                          )}
                          {isMicOn ? (
                            <MicIcon
                              sx={{
                                fontSize: 16,
                                color: isSpeaking ? "#FF9839" : "#ffffff",
                              }}
                            />
                          ) : (
                            <MicOffIcon
                              sx={{ fontSize: 16, color: "#ff7b7b" }}
                            />
                          )}
                        </span>
                      </Box>
                    </Box>
                  );
                })
              ) : (
                <Box className={styles.waitingState}>
                  <Typography sx={{ color: "rgba(255,255,255,0.72)" }}>
                    Waiting for others to join this room...
                  </Typography>
                  {activeRoomCode && (
                    <Typography
                      variant="caption"
                      sx={{
                        display: "block",
                        mt: 0.75,
                        color: "rgba(255,255,255,0.55)",
                      }}
                    >
                      Share code{" "}
                      <Box
                        component="span"
                        sx={{ color: "#FF9839", fontWeight: 700 }}
                      >
                        {activeRoomCode}
                      </Box>{" "}
                      to invite participants
                    </Typography>
                  )}
                </Box>
              )}
            </Box>

            <Box
              className={`${styles.selfTileWrapper} ${
                speakingIds.local ? styles.speakingTile : ""
              }`}
            >
              <video
                className={styles.meetUserVideo}
                ref={localVideoref}
                autoPlay
                muted
                playsInline
              />
              <Box className={styles.participantOverlay}>
                <span className={styles.participantName}>{selfLabel}</span>
                <span className={styles.participantStatus}>
                  {speakingIds.local && (
                    <span className={styles.speakingTag}>Speaking</span>
                  )}
                  {audio ? (
                    <MicIcon
                      sx={{
                        fontSize: 15,
                        color: speakingIds.local ? "#FF9839" : "#ffffff",
                      }}
                    />
                  ) : (
                    <MicOffIcon sx={{ fontSize: 15, color: "#ff7b7b" }} />
                  )}
                </span>
              </Box>
            </Box>

            {showModal && (
              <Paper elevation={0} className={styles.chatRoom}>
                <Box className={styles.chatHeader}>
                  <Typography
                    variant="h6"
                    sx={{ fontWeight: 600, fontSize: "1.05rem" }}
                  >
                    In-Call Chat
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={() => setModal(false)}
                    sx={{ color: "rgba(255,255,255,0.75)" }}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </Box>

                <Box className={styles.chattingDisplay}>
                  {messages.length !== 0 ? (
                    messages.map((item, index) => (
                      <Box key={index} className={styles.chatMessageItem}>
                        <Typography className={styles.chatSender}>
                          {item.sender}
                        </Typography>
                        <Typography className={styles.chatText}>
                          {item.data}
                        </Typography>
                      </Box>
                    ))
                  ) : (
                    <Typography className={styles.emptyChatText}>
                      No messages yet. Say hello to start the conversation.
                    </Typography>
                  )}
                  <div ref={chatEndRef} />
                </Box>

                <Box className={styles.chattingArea}>
                  <TextField
                    fullWidth
                    size="small"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") sendMessage();
                    }}
                    label="Type a message"
                  />
                  <Button
                    variant="contained"
                    onClick={sendMessage}
                    sx={{
                      textTransform: "none",
                      fontWeight: 600,
                      borderRadius: 2,
                      bgcolor: "#D97500",
                      "&:hover": { bgcolor: "#c46800" },
                    }}
                  >
                    Send
                  </Button>
                </Box>
              </Paper>
            )}

            <Box className={styles.buttonContainers}>
              <IconButton
                onClick={handleVideo}
                className={`${styles.controlBtn} ${!video ? styles.controlOff : ""}`}
                title={video ? "Turn camera off" : "Turn camera on"}
              >
                {video ? <VideocamIcon /> : <VideocamOffIcon />}
              </IconButton>

              <IconButton
                onClick={handleAudio}
                className={`${styles.controlBtn} ${!audio ? styles.controlOff : ""}`}
                title={audio ? "Mute microphone" : "Unmute microphone"}
              >
                {audio ? <MicIcon /> : <MicOffIcon />}
              </IconButton>

              {screenAvailable && (
                <IconButton
                  onClick={handleScreen}
                  className={`${styles.controlBtn} ${screen ? styles.controlActive : ""}`}
                  title={screen ? "Stop sharing screen" : "Share screen"}
                >
                  {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                </IconButton>
              )}

              <Badge badgeContent={newMessages} max={99} color="primary">
                <IconButton
                  onClick={toggleChat}
                  className={`${styles.controlBtn} ${showModal ? styles.controlActive : ""}`}
                  title="Toggle chat"
                >
                  <ChatIcon />
                </IconButton>
              </Badge>

              <IconButton
                onClick={handleEndCall}
                className={styles.endCallBtn}
                title="Leave call"
              >
                <CallEndIcon />
              </IconButton>
            </Box>
          </Box>
        )}
      </Box>
    </ThemeProvider>
  );
}