import React from "react";
import { Link, useNavigate } from "react-router-dom";
import "../App.css";

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="landingPageContainer">
      <nav className="customNavbar">
        <div className="navHeader">
          <h2>
            Meet<span style={{ color: "#ff9839" }}>Sphere</span>
          </h2>
        </div>

        <div className="navlist">
          <button
            type="button"
            className="navOutlineBtn"
            onClick={() => navigate("/aljk23")}
          >
            Join as Guest
          </button>
          <button
            type="button"
            className="navOutlineBtn"
            onClick={() => navigate("/auth")}
          >
            Register
          </button>
          <button
            type="button"
            className="navSolidBtn"
            onClick={() => navigate("/auth")}
          >
            Login
          </button>
        </div>
      </nav>

      <div className="landingMainContainer">
        <div className="landingHeroInner">
          <div className="heroTextBlock">
            <h1>
              <span>Connect</span> with your loved ones
            </h1>
            <p>Cover a distance by MeetSphere</p>
            <div role="button" className="getStartedBtn">
              <Link to="/auth">Get Started</Link>
            </div>
          </div>

          <div className="heroImageBlock">
            <img src="/mobile.png" alt="MeetSphere video call preview" />
          </div>
        </div>
      </div>

      <footer className="landingFooter">
        <span>
          MeetSphere • Built by{" "}
          <a
            href="https://krishnakunaldadhich.github.io/portfolio"
            target="_blank"
            rel="noreferrer"
          >
            Krishna Kunal Dadhich
          </a>
        </span>
      </footer>
    </div>
  );
}