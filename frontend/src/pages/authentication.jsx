import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import TextField from "@mui/material/TextField";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import Typography from "@mui/material/Typography";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { Snackbar, Alert } from "@mui/material";
import { Link } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";

const meetSphereTheme = createTheme({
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
          "& input:-webkit-autofill, & input:-webkit-autofill:hover, & input:-webkit-autofill:focus, & input:-webkit-autofill:active": {
            WebkitBoxShadow: "0 0 0 1000px #181c30 inset !important",
            WebkitTextFillColor: "#ffffff !important",
            caretColor: "#ffffff",
            borderRadius: "inherit",
            transition: "background-color 5000s ease-in-out 0s",
          },
        },
      },
    },
  },
});

export default function Authentication() {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [formState, setFormState] = React.useState(0); // 0 = Sign In, 1 = Sign Up
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const { handleRegister, handleLogin } = React.useContext(AuthContext);

  const handleAuth = async (e) => {
    if (e) e.preventDefault();
    setError("");

    if (!username.trim() || !password.trim() || (formState === 1 && !name.trim())) {
      setError("Please fill in all required fields.");
      return;
    }

    setLoading(true);
    try {
      if (formState === 0) {
        await handleLogin(username.trim(), password);
      } else {
        const result = await handleRegister(name.trim(), username.trim(), password);
        setName("");
        setUsername("");
        setPassword("");
        setMessage(result || "Registration successful! Please sign in.");
        setOpen(true);
        setFormState(0);
      }
    } catch (err) {
      console.error(err);
      const errMsg =
        err?.response?.data?.message || "Something went wrong. Please try again.";
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemeProvider theme={meetSphereTheme}>
      <Grid container component="main" sx={{ minHeight: "100vh" }}>
        <CssBaseline />

        {/* Left Branding Panel */}
        <Grid
          item
          xs={false}
          sm={5}
          md={7}
          sx={{
            display: { xs: "none", sm: "flex" },
            flexDirection: "column",
            justifyContent: "space-between",
            p: 5,
            backgroundImage:
              "linear-gradient(rgba(10, 12, 22, 0.72), rgba(10, 12, 22, 0.84)), url('/background.png')",
            backgroundRepeat: "no-repeat",
            backgroundSize: "cover",
            backgroundPosition: "center",
            borderRight: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <Typography
            component={Link}
            to="/"
            sx={{
              color: "#fff",
              textDecoration: "none",
              fontSize: "1.55rem",
              fontWeight: 700,
              letterSpacing: "-0.02em",
              width: "fit-content",
            }}
          >
            MeetSphere
          </Typography>

          <Box sx={{ maxWidth: 460, mb: 4 }}>
            <Typography
              variant="h3"
              sx={{
                fontWeight: 700,
                lineHeight: 1.18,
                color: "#fff",
                mb: 1.5,
              }}
            >
              <Box component="span" sx={{ color: "#FF9839" }}>
                Connect
              </Box>{" "}
              with your loved ones
            </Typography>
            <Typography sx={{ color: "rgba(255, 255, 255, 0.78)", fontSize: "1.05rem" }}>
              Sign in to create instant video rooms, join with a code, and keep your meeting history in one place.
            </Typography>
          </Box>

          <Typography sx={{ fontSize: "0.82rem", color: "rgba(255, 255, 255, 0.55)" }}>
            MeetSphere • Built by Krishna Kunal Dadhich
          </Typography>
        </Grid>

        {/* Right Auth Form Panel */}
        <Grid
          item
          xs={12}
          sm={7}
          md={5}
          component={Paper}
          elevation={0}
          square
          sx={{
            backgroundColor: "#111424",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
          }}
        >
          <Box
            sx={{
              px: { xs: 3, sm: 5 },
              py: 6,
              width: "100%",
              maxWidth: 440,
              mx: "auto",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <Box sx={{ alignSelf: "flex-start", mb: 3 }}>
              <Link
                to="/"
                style={{
                  color: "rgba(255, 255, 255, 0.65)",
                  textDecoration: "none",
                  fontSize: "0.88rem",
                }}
              >
                ← Back to Home
              </Link>
            </Box>

            <Avatar sx={{ mb: 1.5, bgcolor: "#D97500" }}>
              <LockOutlinedIcon />
            </Avatar>

            <Typography component="h1" variant="h5" sx={{ fontWeight: 600, mb: 2.5 }}>
              {formState === 0 ? "Welcome back" : "Create an account"}
            </Typography>

            {/* Sign In / Sign Up Switch */}
            <Box
              sx={{
                display: "flex",
                width: "100%",
                gap: 1,
                mb: 2,
                p: 0.5,
                borderRadius: 2,
                bgcolor: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
              }}
            >
              <Button
                fullWidth
                variant={formState === 0 ? "contained" : "text"}
                onClick={() => {
                  setFormState(0);
                  setError("");
                }}
                sx={{
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: 1.5,
                  color: formState === 0 ? "#fff" : "rgba(255,255,255,0.7)",
                }}
              >
                Sign In
              </Button>
              <Button
                fullWidth
                variant={formState === 1 ? "contained" : "text"}
                onClick={() => {
                  setFormState(1);
                  setError("");
                }}
                sx={{
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: 1.5,
                  color: formState === 1 ? "#fff" : "rgba(255,255,255,0.7)",
                }}
              >
                Sign Up
              </Button>
            </Box>

            <Box component="form" onSubmit={handleAuth} noValidate sx={{ width: "100%" }}>
              {formState === 1 && (
                <TextField
                  margin="normal"
                  required
                  fullWidth
                  id="fullname"
                  label="Full Name"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              )}

              <TextField
                margin="normal"
                required
                fullWidth
                id="username"
                label="Username"
                name="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus={formState === 0}
              />

              <TextField
                margin="normal"
                required
                fullWidth
                id="password"
                label="Password"
                name="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              {error && (
                <Typography
                  sx={{
                    color: "#ff6b6b",
                    fontSize: "0.88rem",
                    mt: 1,
                  }}
                >
                  {error}
                </Typography>
              )}

              <Button
                type="submit"
                fullWidth
                disabled={loading}
                variant="contained"
                sx={{
                  mt: 3,
                  mb: 2,
                  py: 1.2,
                  fontSize: "0.98rem",
                  fontWeight: 600,
                  textTransform: "none",
                  borderRadius: 2,
                  bgcolor: "#D97500",
                  "&:hover": { bgcolor: "#c46800" },
                }}
              >
                {loading
                  ? "Please wait..."
                  : formState === 0
                  ? "Login"
                  : "Register"}
              </Button>
            </Box>
          </Box>
        </Grid>
      </Grid>

      <Snackbar
        open={open}
        autoHideDuration={4000}
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setOpen(false)}
          severity="success"
          variant="filled"
          sx={{ width: "100%" }}
        >
          {message}
        </Alert>
      </Snackbar>
    </ThemeProvider>
  );
}