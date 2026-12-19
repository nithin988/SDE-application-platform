import type { Profile } from "./schemas";

/**
 * Starter profile transcribed from the resume already public in the portfolio repo.
 * Phone and email are deliberately blank: personal contact data never ships in the bundle.
 */
export const STARTER_PROFILE: Profile = {
  contact: { name: "A Nithin", phone: "", email: "", linkedin: "", github: "github.com/nithin988", portfolio: "", location: "India" },
  summary: "",
  skills: [
    { label: "Languages", items: "Java, Python, TypeScript, JavaScript, SQL, Solidity" },
    { label: "Frontend", items: "React, Vite, TanStack Query, Tailwind CSS, Material UI, Storybook" },
    { label: "Backend & Data", items: "Node.js, Express.js, REST APIs, WebSocket, MySQL, Firestore" },
    { label: "Cloud & DevOps", items: "AWS (EC2), GCP (Cloud Run, Cloud Build), Docker, GitHub Actions, CI/CD" },
    { label: "Core Concepts", items: "Data Structures & Algorithms, System Design, Distributed Caching, OOP" },
  ],
  experience: [
    { company: "Kimaru.ai", title: "Lead Software Development Engineer", location: "Remote", dates: "May 2026 \u2013 Present", bullets: [
      "Own frontend architecture for an AI decision-intelligence platform, designing a configurable React and TypeScript foundation that onboards new enterprise clients without code changes.",
      "Partner with founders on enterprise pursuits, translating each prospect's operational challenges into targeted use cases and delivering tailored product demonstrations that anchor new-client pitches.",
      "Built and launched the company's internal project-management platform end to end on GCP (Cloud Run, Firestore), giving the entire team a single source of truth for planning, ownership and daily progress.",
    ] },
    { company: "Kimaru.ai", title: "Software Development Engineer", location: "Remote", dates: "Aug 2025 \u2013 Apr 2026", bullets: [
      "Reduced cloud operating costs by 52% by containerizing services with Docker and right-sizing AWS EC2 capacity, while sustaining 99.9% availability.",
      "Diagnosed recurring API timeouts in geographic route computation and introduced a caching layer with automated API-key failover, improving load times by 80% and eliminating rate-limit outages.",
      "Led the migration of a 10,000-line codebase to a modular TypeScript architecture, decoupling business logic from presentation and reducing runtime errors by 40%.",
    ] },
    { company: "Kimaru.ai", title: "Software Development Engineer Intern", location: "Remote", dates: "May 2025 \u2013 Jul 2025", bullets: [
      "Automated backend API validation with 10+ Postman test suites, reducing manual QA effort by 25%.",
      "Built reusable React and Material UI components, establishing a shared UI library across 3 core product modules.",
    ] },
    { company: "CodeAlpha", title: "Web Development Intern", location: "Remote", dates: "Jul 2023 \u2013 Aug 2023", bullets: [
      "Built a state-persistent, multi-page survey application with distributed backend integration, achieving 99% data accuracy and reliability.",
      "Deployed a streaming-platform interface on WordPress and tuned the theme for production-grade performance.",
    ] },
  ],
  projects: [
    { name: "DSA Mastery \u00B7 Interactive DSA Learning Site", tech: "Python, JavaScript, Java, GitHub Pages", link: "github.com/nithin988/dsa-mastery", bullets: [
      "Built a Python static-site generator for 19 data-structure and algorithm topics, with step-by-step algorithm animations, Java and Python solutions and curated LeetCode problem ladders.",
      "Wrote an automated verification pipeline that compiles every Java snippet, runs Python and Java test cases and checks for dead code before each publish.",
    ] },
    { name: "Decentralized Real-Time Web3 Application", tech: "React, Node.js, WebSocket, Solidity", link: "", bullets: [
      "Architected a blockchain application with Solidity smart contracts for secure on-chain transactions and MetaMask-based authentication.",
      "Designed a low-latency WebSocket layer that synchronizes state across concurrent user sessions in real time.",
    ] },
    { name: "buyCrypt \u00B7 Crypto Trading Platform", tech: "React, Material UI, Storybook", link: "", bullets: [
      "Developed a scalable cryptocurrency trading platform in React using Atomic Design, with a reusable component library documented in Storybook.",
      "Integrated RESTful APIs and optimized client-side rendering for responsive, real-time price and state updates.",
    ] },
  ],
  education: [
    { school: "Vellore Institute of Technology, Amaravati", degree: "B.Tech in Computer Science and Engineering; CGPA: 8.76/10", dates: "Nov 2021 \u2013 May 2025" },
    { school: "Narayana Junior College, Vijayawada", degree: "Class XII (BIEAP); Marks: 988/1000 (98.8%)", dates: "Jun 2019 \u2013 May 2021" },
  ],
  achievements: [
    "Earned 5+ LeetCode badges, including the 50-day and 100-day consistency badges, through sustained problem-solving practice.",
    "Ranked in the Top 10 among competing teams at the VIT-AP National Hackathon 2022.",
  ],
  certifications: ["MERN Stack Certification (MongoDB, Express.js, React, Node.js)"],
  personality: "Ownership of work from design to launch; cost- and performance-minded; works directly with founders and clients; picks up new stacks quickly.",
  stretch: "", never: "", facts: "",
};
