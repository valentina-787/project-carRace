import { cleanName } from "./modules/sanitize.js";

// default starting color
const DEFAULT_CAR_COLOR = "pink";

// handles the pre race screen - type a name, hit play
class Lobby {
  constructor() {
    this.playerId = "solo-player";
    this.playerName = `Player_${Math.floor(Math.random() * 10000)}`;

    this.getElements();
    this.setupEvents();
  }

  getElements() {
    this.nameInput = document.getElementById("player-name-input");
    this.playButton = document.getElementById("play-btn");

    this.colorButtons = document.querySelectorAll(".color-option");
    this.selectedColor = DEFAULT_CAR_COLOR;

    this.nameInput.value = this.playerName;
  }

  setupEvents() {
    this.nameInput.addEventListener("input", () => {
      this.playerName =
        cleanName(this.nameInput.value, "") ||
        `Player_${Math.floor(Math.random() * 10000)}`;
    });

    this.colorButtons.forEach((button) => {
      button.addEventListener("click", () => {
        this.selectedColor = button.dataset.color;

        document.dispatchEvent(
          new CustomEvent("carColorChange", {
            detail: this.selectedColor,
          })
        );

        this.colorButtons.forEach((colorButton) => {
          colorButton.classList.remove("selected");
        });

        button.classList.add("selected");
      });
    });

    this.playButton.addEventListener("click", () => {
      if (this.nameInput.value.trim()) {
        this.playerName = cleanName(this.nameInput.value);
      }

      this.startGame();
    });
  }

  startGame() {
    const gameConfig = {
      type: "startGame",
      trackId: "map1",
      players: [
        {
          id: this.playerId,
          name: this.playerName,
          isHost: true,
          playerColor: this.selectedColor,
        },
      ],
    };

    sessionStorage.setItem("gameConfig", JSON.stringify(gameConfig));

    window.location.href = "game.html";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  new Lobby();

  // controls/about popup
  const infoButton = document.getElementById("info-btn");
  const infoPopup = document.getElementById("info-popup");
  const closeInfoButton = document.getElementById("close-info-btn");

  if (infoButton && infoPopup && closeInfoButton) {
    infoButton.addEventListener("click", () => {
      infoPopup.classList.remove("hidden");
    });

    closeInfoButton.addEventListener("click", () => {
      infoPopup.classList.add("hidden");
    });

    infoPopup.addEventListener("click", (event) => {
      if (
        event.target === infoPopup ||
        event.target.classList.contains("info-overlay")
      ) {
        infoPopup.classList.add("hidden");
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !infoPopup.classList.contains("hidden")) {
        infoPopup.classList.add("hidden");
      }
    });
  }
});
