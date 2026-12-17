# EmotiEcho

**Personal Day and Night Emotion Tracking and Analysis System**

EmotiEcho is a personal emotion tracking and analysis system designed to help users record, organize, and understand their emotional experiences throughout the day and night.

The system integrates daily events, daytime emotional reviews, dreams, and sleep records to provide a more comprehensive view of emotional patterns over time.

## Features

### 1. Daily Event Tracking
- Record daily events with dates, times, titles, and descriptions.
- Associate multiple emotions with each event.
- Rate the intensity of each emotion on a scale of 0–10.
- Record sentiment scores for emotional analysis.

### 2. Daytime Emotional Review
- Record the main emotion of the day.
- Rate emotional intensity.
- Record an overall sentiment score.
- Review and manage daytime emotional records.

### 3. Dream Recording
- Record dream content.
- Divide dreams into multiple segments.
- Associate multiple emotions with each dream segment.
- Preserve AI-generated content and user-confirmed content separately.
- Edit and manage dream records.

### 4. Sleep Tracking
- Record sleep start and end times.
- Record sleep quality.
- Associate dreams with relevant sleep records.
- Support sleep records that cross midnight.

### 5. Emotion Management
- Manage available emotion categories.
- Assign sentiment values to emotions.
- Support emotion selection across different record types.

### 6. Statistics and Visualization
- Visualize daytime and nighttime emotional changes.
- Analyze emotional intensity and sentiment distributions.
- Display daily timelines containing events, sleep records, and dreams.
- Support daily and long-term statistical analysis.

## Technology Stack

### Backend
- Python 3.12
- FastAPI
- SQLAlchemy
- Pydantic
- Uvicorn

### Frontend
- HTML5
- CSS3
- JavaScript (ES Modules)
- Chart.js

### Database
- SQLite

### Data Analysis
- Pandas
- NumPy

## Project Structure

```text
EmotiEcho/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── db/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── utils/
│   │   └── main.py
│   │
│   └── tests/
│
├── database/
│   └── (SQLite database is generated locally)
│
├── docs/
│   ├── generate_sample_data.py
│   └── initialize_emotions.py
│
├── frontend/
│   ├── assets/
│   │   └── images/
│   ├── css/
│   ├── js/
│   └── index.html
│
├── start_emotiecho.bat
├── start_emotiecho_hidden.vbs
├── .env.example
├── .gitignore
├── README.md
└── requirements.txt
```

## Installation and Setup

### Prerequisites

Before running EmotiEcho, make sure the following software is installed:

- Python 3.12
- Git (optional, if cloning the repository)
- A modern web browser

### 1. Download the Project

Clone the repository:

```bash
git clone https://github.com/wyunov11-star/EmotiEcho.git
cd EmotiEcho
```

Alternatively, download the project as a ZIP file from GitHub and extract it.

### 2. Create a Virtual Environment

Open a terminal in the project root directory.

For Windows PowerShell:

```powershell
python -m venv .EchoEnv
```

Activate the environment:

```powershell
.\.EchoEnv\Scripts\Activate.ps1
```

If PowerShell blocks script execution, run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

Then activate the environment again.

### 3. Install Dependencies

Make sure the terminal is in the project root directory.

```powershell
pip install -r requirements.txt
```

### 4. Environment Configuration

The project includes an `.env.example` file as a reference for environment variables.

If local environment configuration is needed, copy `.env.example` and rename the copy to `.env`.

Do not upload personal credentials, passwords, or sensitive configuration values to GitHub.

### 5. Initialize Emotion Categories

The project includes an emotion initialization script:

```text
docs/initialize_emotions.py
```

Run the following command from the project root directory:

```powershell
python docs/initialize_emotions.py
```

This script initializes the emotion categories used by the system.

### 6. Start the Backend Server

Open a terminal and navigate to the backend directory:

```powershell
cd backend
```

Start the FastAPI server:

```powershell
python -m uvicorn app.main:app --reload
```

The backend API will be available at:

```text
http://127.0.0.1:8000
```

FastAPI interactive API documentation:

```text
http://127.0.0.1:8000/docs
```

Keep this terminal running while using the application.

### 7. Start the Frontend

Open a second terminal in the project root directory.

Run:

```powershell
python -m http.server 5500 --directory frontend
```

Open the application in a web browser:

```text
http://127.0.0.1:5500/
```

Keep both the backend and frontend servers running while using EmotiEcho.

## Quick Start (Windows)

EmotiEcho provides two Windows startup scripts to simplify application startup.

### Standard Startup

Double-click:

```text
start_emotiecho.bat
```

This script is provided to simplify starting the application.

### Hidden Console Startup

Double-click:

```text
start_emotiecho_hidden.vbs
```

This script launches the startup process without displaying the command prompt window.

Both scripts are intended for Windows users.

For the first-time setup, create the virtual environment and install the required dependencies before using the startup scripts.

If the startup scripts cannot be executed, use the manual startup instructions above.

## Database Initialization

EmotiEcho uses SQLite as its local database.

The database file is stored at:

```text
database/emotiecho.db
```

The database tables are initialized by the backend application.

The database file is generated locally and is not included in the GitHub repository.

Users do not need to manually create the database before starting the application.

**Important:** The SQLite database stores local records. Back up the database file before deleting or replacing it.

## Sample Data

The project includes a sample data generation script:

```text
docs/generate_sample_data.py
```

This script generates simulated records covering the period from November 1 to December 16, 2026.

The sample dataset allows users to explore the statistics and visualization features with a larger collection of records.

Run the following command from the project root directory:

```powershell
python docs/generate_sample_data.py
```

The script is separate from the normal application startup process and must be executed manually.

Before running the script, make sure the target database is correct. Back up existing records when necessary.

## Testing

The backend includes tests for:

- Database model constraints.
- ORM relationships.
- Sleep record database constraints.
- API functionality.
- System health and endpoint availability.

To run the model constraint tests:

```powershell
cd backend
python -m tests.test_model_constraints
```

To run the sleep database constraint tests:

```powershell
python -m tests.test_sleep_database_constraints
```

## Development Status

The current prototype includes:

- Daily event management.
- Daytime emotional reviews.
- Dream recording and segmentation.
- Sleep tracking.
- Emotion management.
- Daily statistics and visualizations.
- Long-term statistical analysis.
- Backend API and database integration.
- Frontend and backend communication.

### Future Improvements

- Data export, import, and backup.
- Improved user experience and accessibility.
- Further emotional pattern analysis.
- Additional statistical and visualization features.

## Privacy and Data

EmotiEcho currently uses a local SQLite database to store personal emotional records, dream content, and sleep information.

The application is designed for local development and demonstration.

Users should keep their database files secure and avoid sharing personal records publicly.

## License

This project is currently developed as an academic and personal software project.

No open-source license has been assigned yet.
