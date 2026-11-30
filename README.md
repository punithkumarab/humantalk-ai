# 🤖 HumanTalk AI - AI-Powered Interview Platform

## 📌 About the Project

HumanTalk AI is an AI-powered interview platform designed to help organizations conduct structured, human-like interviews and screen candidates more efficiently.

The platform supports real-time candidate evaluation, interview reporting, and HR handoff while keeping human oversight involved in important hiring decisions.

> ⚠️ **Important:** HumanTalk AI is an interview-support tool. It should not make final hiring decisions independently. All candidate evaluations should be reviewed by qualified human recruiters and hiring managers.

## 🚀 Features

- 🤖 AI-powered interview experience
- 💬 Human-like interview conversations
- 📋 Structured interview questions
- 📊 Real-time candidate evaluation
- 📈 Detailed interview reports and analytics
- 👥 HR handoff integration
- ⚖️ Ethical screening with human oversight
- 📱 Responsive user interface
- 🔐 Supabase integration for application data
- ⚡ Fast development using Vite

## 🎯 Project Objectives

- Help companies conduct structured interviews.
- Reduce repetitive screening work for HR teams.
- Provide consistent interview experiences.
- Generate useful candidate evaluation reports.
- Support human decision-making with organized insights.
- Promote responsible and transparent use of AI in recruitment.

## 🛠️ Technologies Used

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Supabase
- JavaScript
- Node.js
- npm

## 🔄 Application Workflow

```text
Candidate Opens Platform
          ↓
Candidate Starts Interview
          ↓
AI Asks Structured Questions
          ↓
Candidate Provides Answers
          ↓
System Records Interview Responses
          ↓
AI Generates Evaluation Insights
          ↓
Report Is Prepared
          ↓
HR Reviews Results
          ↓
Human Makes Final Decision
```

## 📊 Main Modules

### Candidate Interview

Candidates can participate in an interactive interview through a modern web interface.

### AI Interview Assistant

The AI assistant asks interview questions and maintains a structured interview flow.

### Candidate Evaluation

The platform organizes interview responses and generates evaluation insights based on the configured criteria.

### HR Handoff

Interview results can be shared with HR or hiring managers for human review.

### Reports and Analytics

The platform presents interview summaries, candidate responses, evaluation details, and other useful insights.

## 📁 Project Structure

```text
HumanTalk-AI/
│
├── src/
│   ├── components/       # Reusable UI components
│   ├── pages/            # Application pages
│   ├── hooks/            # Custom React hooks
│   ├── integrations/    # Supabase integration
│   ├── lib/              # Utility functions
│   ├── assets/           # Images and static assets
│   ├── App.tsx           # Main application component
│   ├── main.tsx          # Application entry point
│   └── index.css         # Global styles
│
├── public/               # Public static files
├── supabase/             # Supabase configuration and database files
├── package.json          # Project dependencies and scripts
├── vite.config.ts        # Vite configuration
├── tailwind.config.ts    # Tailwind CSS configuration
├── tsconfig.json         # TypeScript configuration
└── README.md             # Project documentation
```

## 💻 Prerequisites

Before running this project, install:

- Node.js
- npm
- Git
- A code editor such as VS Code

You can install Node.js using [nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

Check whether Node.js and npm are installed:

```bash
node --version
npm --version
```

## ▶️ Run Locally

### 1. Clone the Repository

```bash
git clone https://github.com/punithkumarab/humantalk-ai.git
```

### 2. Navigate to the Project Directory

```bash
cd humantalk-ai
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

Or bind explicitly to IPv4 on port `5173`:

```bash
npm run dev -- --host 127.0.0.1 --port 5173
```

The application will be available locally at:

- **Localhost (default `vite.config.ts` port):** [http://localhost:8080/](http://localhost:8080/)
- **Localhost (IPv4 port `5173`):** [http://127.0.0.1:5173/](http://127.0.0.1:5173/) / [http://localhost:5173/](http://localhost:5173/)
- **Production preview (`npm run preview`):** [http://localhost:4173/](http://localhost:4173/)

## 📜 Available Commands

### Start Development Server

```bash
npm run dev
```

### Create Production Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

### Run Linting

```bash
npm run lint
```

## 🔐 Supabase Configuration

If the application uses Supabase, create a `.env` file in the project root.

Example:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Never upload your `.env` file or private keys to GitHub.

Add this to `.gitignore`:

```gitignore
.env
.env.local
.env.*.local
```

Restart the development server after changing environment variables:

```bash
npm run dev
```

## ✏️ Edit Directly on GitHub

You can edit project files directly on GitHub:

1. Open the required file.
2. Click the pencil icon.
3. Make your changes.
4. Enter a commit message.
5. Click **Commit changes**.

For larger changes, clone the repository and work locally.

## ☁️ Use GitHub Codespaces

1. Open the repository on GitHub.
2. Click the green **Code** button.
3. Select the **Codespaces** tab.
4. Click **Create codespace on main**.
5. Edit files using the browser-based development environment.
6. Run the application with:

```bash
npm run dev
```

7. Commit and push your changes after testing.

## 🌐 Deployment

HumanTalk AI can be deployed on platforms such as:

- Vercel
- Netlify
- Render
- GitHub Pages, for frontend-only builds

### Build the Project

```bash
npm run build
```

The production files will be generated in:

```text
dist/
```

### Deploy on Vercel

1. Push the project to GitHub.
2. Sign in to Vercel.
3. Click **Add New Project**.
4. Import the GitHub repository.
5. Add the required Supabase environment variables.
6. Click **Deploy**.

### Deploy on Netlify

1. Push the project to GitHub.
2. Sign in to Netlify.
3. Choose **Add new site**.
4. Import the GitHub repository.
5. Set the build command:

```text
npm run build
```

6. Set the publish directory:

```text
dist
```

7. Add the required Supabase environment variables.
8. Deploy the application.

### Deploy on Render (Static Site)

1. Push the project to GitHub.
2. In Render, create a new **Static Site** (do **not** use a Python Web Service or `gunicorn app:app`; alternatively use the included `render.yaml` Blueprint).
3. Set the build command:

```text
bun install --frozen-lockfile && bun run build
```

4. Set the publish directory:

```text
dist
```

5. Leave the start command empty, add a rewrite rule (`/*` → `/index.html`) for React Router, and configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

## ⚖️ Responsible AI and Ethical Considerations

HumanTalk AI should be used responsibly in recruitment.

Important principles include:

- Human recruiters must review AI-generated evaluations.
- AI should not make final hiring decisions independently.
- Candidate data must be stored securely.
- Candidates should be informed when AI is involved.
- Evaluation criteria should be reviewed for bias.
- The system should support reasonable accessibility requirements.
- Personal data should not be retained longer than necessary.
- Candidates should have a way to request human review.

AI-generated interview results are recommendations and should not be treated as objective or error-free judgments.

## 🔒 Privacy and Security

- Do not expose Supabase service-role keys in frontend code.
- Store private credentials in environment variables.
- Use Supabase Row Level Security where appropriate.
- Avoid storing unnecessary candidate information.
- Protect interview recordings and responses.
- Use secure authentication for HR and administrator features.
- Remove test candidate data before production deployment.

## 🚀 Future Improvements

- Add candidate authentication.
- Add HR and administrator dashboards.
- Add customizable interview templates.
- Add role-specific question banks.
- Add interview scheduling.
- Add multilingual interview support.
- Add accessibility improvements.
- Add secure audio and video interview support.
- Add candidate feedback functionality.
- Add bias and fairness monitoring.
- Add interview comparison tools for recruiters.
- Add automated report export.
- Add role-based access control.
- Add audit logs for evaluation changes.

## 📸 Screenshots

Add screenshots of your application here:

```markdown







```

## 👨‍💻 Author

**Punith Kumar A.B**

B.E. in Artificial Intelligence and Machine Learning Engineering  
Davanagere, Karnataka, India

- GitHub: [@punithkumarab](https://github.com/punithkumarab)
- LinkedIn: [punithkumarab](https://www.linkedin.com/in/punithkumarab/)
- Email: [punithkumar0927@gmail.com](mailto:punithkumar0927@gmail.com)

## 📜 License

This project was created for educational and portfolio purposes.

---

⭐ If you find this project useful, consider giving the repository a star.
