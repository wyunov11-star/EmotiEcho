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
│   └── emotiecho.db
│
├── docs/
│
├── frontend/
│   ├── assets/
│   │   └── images/
│   │
│   ├── css/
│   ├── js/
│   └── index.html
│
├── .EchoEnv/
├── README.md
└── requirements.txt
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/EmotiEcho.git
cd EmotiEcho
```

Replace `YOUR_USERNAME` with your GitHub username.

### 2. Create a Virtual Environment

Windows PowerShell:

```powershell
python -m venv .EchoEnv
```

Activate the environment:

```powershell
.\.EchoEnv\Scripts\Activate.ps1
```

### 3. Install Dependencies

```powershell
pip install -r requirements.txt
```

### 4. Start the Backend Server

```powershell
cd backend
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

### 5. Open the Frontend

Open `frontend/index.html` using a local development server, such as the VS Code Live Server extension.

Ensure that the frontend API configuration points to the running backend server.

## Testing

The backend includes tests for:

- Database model constraints.
- ORM relationships.
- API functionality.
- Sleep record database constraints.
- System health and endpoint availability.

To run the system check:

```powershell
cd backend
python -m tests.check_system
```

## Development Status

EmotiEcho is currently under active development.

The existing prototype includes:

- Daily event management.
- Daytime emotional reviews.
- Dream recording and segmentation.
- Sleep tracking.
- Emotion management.
- Daily statistics and visualizations.
- Backend API and database integration.

### Planned Improvements

- Browser-based local data storage using IndexedDB.
- Data export, import, and backup.
- Public web deployment.
- Improved user experience and accessibility.
- Further emotional pattern analysis.

The planned browser-based storage architecture has not yet been implemented.

## Privacy and Data

The current development version uses a local SQLite database.

Before public release, the system will be updated to ensure that personal emotional records and dream data are handled appropriately.

## License

This project is currently developed as an academic and personal software project. No open-source license has been assigned yet.