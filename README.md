# 🚀 CareerPilot AI – Your AI-Powered Career Coach

**Discover your potential. Build your career. Know what's next.**

CareerPilot AI is an AI-powered career guidance platform designed to help students and job seekers understand their career opportunities, identify skill gaps, and plan their professional growth.

Using Google's Gemini AI, CareerPilot aims to make career planning smarter, more accessible, and personalized.

## ✨ Key Highlights

- 🤖 **AI-Powered Career Guidance** – Get personalized career insights using Google Gemini AI.
- 🎯 **Career Planning** – Explore career directions based on your interests and goals.
- 📄 **Resume Assistance** – Support for analyzing and improving career documents.
- 📊 **Skill Development** – Understand skills relevant to your career goals.
- 🔥 **Firebase Integration** – Backend infrastructure and data management.
- 🔐 **Security-Focused Architecture** – Firestore security rules designed to protect user data.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React 19 | Frontend development |
| TypeScript | Type safety |
| Vite | Development and build tooling |
| Tailwind CSS | UI styling |
| Google Gemini API | AI capabilities |
| Firebase | Backend and authentication infrastructure |
| Cloud Firestore | Data storage |
| Express.js | Backend server |
| Node.js | Runtime environment |
| Lucide React | Icons |
| Recharts | Data visualization |

## 📁 Project Structure

```text
career-coach-/
│
├── frontend/
│   ├── src/               # React frontend source code
│   ├── index.html
│   ├── tsconfig.json
│   └── vite.config.ts
├── backend/
│   ├── netlify/functions/ # Serverless API wrapper
│   ├── server-app.ts      # Express API routes & Gemini integration
│   ├── server.ts          # Express + Vite server
│   └── tsconfig.json
├── .env.example           # Environment configuration example
├── firestore.rules        # Firestore security rules
├── firebase-blueprint.json
├── netlify.toml
├── package.json
├── server.ts              # Root server entrypoint
└── tsconfig.json
```

## ⚙️ Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Arjunjayraj/career-coach-.git
```

### 2. Navigate to the Project

```bash
cd career-coach-
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root.

```env
GEMINI_API_KEY=your_gemini_api_key
APP_URL=http://localhost:3000
```

Add your API key securely. Never publish private API keys or credentials.

### 5. Run the Development Server

```bash
npm run dev
```

### 6. Build the Project

```bash
npm run build
```

## 🔒 Security

Security is an important part of CareerPilot AI.

- Firestore security rules.
- User-specific data access restrictions.
- Email verification requirements.
- Input validation and field restrictions.
- Protection against unauthorized data access.

## 🎯 Project Objective

The goal of CareerPilot AI is to simplify career planning by bringing AI-powered guidance, career exploration, and skill development into one platform.

It aims to help students make informed career decisions and take meaningful steps toward their professional goals.

## 👨‍💻 Developer

**Arjun Jayraj**

BCA – Cloud Computing

Kristu Jayanti University

- GitHub: [@Arjunjayraj](https://github.com/Arjunjayraj)
- LinkedIn: [Arjun Jayraj](https://www.linkedin.com/in/arjun-jayraj-cloud/)

## 🌟 Support

If you find this project interesting, consider giving the repository a ⭐ on GitHub!

---

**Built with ❤️ by Arjun Jayraj**

*Your career. Your direction. Your next step.*
