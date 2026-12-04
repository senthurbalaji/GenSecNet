# GenSecNet: Enhancing Autonomous Threat Mitigation

A Generative AI-Driven Framework for Real-Time Cyber Incident Response and Log Analysis.

## 1. Project Overview
GenSecNet is an AI-powered defensive cybersecurity platform that helps security analysts:
- Upload and analyze network security logs.
- Detect suspicious network activity using machine learning.
- Retrieve relevant cybersecurity knowledge using RAG.
- Generate evidence-grounded incident explanations using an LLM.

## 2. Prerequisites
**Important**: The system environment currently lacks `python` and `node`. You must install these dependencies before you can start GenSecNet.
- [Python 3.10+](https://www.python.org/downloads/)
- [Node.js 18+](https://nodejs.org/en/download/)

## 3. Installation

### Backend Setup
1. Open a terminal and navigate to the `backend` directory.
2. Create a virtual environment:
   `python -m venv venv`
3. Activate the virtual environment:
   - Windows: `venv\Scripts\activate`
   - Linux/Mac: `source venv/bin/activate`
4. Install dependencies:
   `pip install -r requirements.txt`
5. Run the server:
   `uvicorn app.main:app --reload`
6. For an existing installation with no admin account, promote the intended
   registered account once with `python -m app.bootstrap_admin your-email@example.com`.
   Admins can create admin, analyst, and viewer accounts from Settings.

### Frontend Setup
1. Open a terminal and navigate to the `frontend` directory.
2. Install dependencies:
   `npm install`
3. Run the development server:
   `npm run dev`

### Database Setup
GenSecNet uses SQLite for local development by default. When the backend starts, it will automatically create `gensecnet.db` with the necessary tables. For production, set the `DATABASE_URL` in your `.env` file to a PostgreSQL connection string.

### Dataset Setup (CICIDS2017)
Download the CICIDS2017 dataset from [UNB](https://www.unb.ca/cic/datasets/ids-2017.html) and place the CSV files in `datasets/cicids2017/`. If missing, the app will generate synthetic fallback data.

### LLM Configuration
Create a `.env` file in the `backend` directory. To use OpenAI for incident
analysis, set:
```
LLM_PROVIDER=openai
OPENAI_API_KEY=your_openai_api_key
LLM_MODEL_NAME=gpt-4o-mini
```
Keep the API key private. Start the backend from the `backend` directory with
`uvicorn app.main:app --reload --env-file .env`. OpenAI is called when an
analyst/admin runs **Analyze** on an incident. If the provider is not set to
`openai`, incident analysis keeps using the ML-only fallback.

## 4. Features & Architecture
- **FastAPI Backend**: Handles ML inference, RAG, and REST API routing.
- **React/Vite Frontend**: A modern dark-mode Security Operations Center dashboard.
- **XGBoost/RandomForest**: Used for threat detection.
- **ChromaDB**: Used for local RAG vector search.

## 5. Data and model notes
The application uses its configured backend database and trained model artifacts. The SOC interface does not provide a production demo-data switch.
