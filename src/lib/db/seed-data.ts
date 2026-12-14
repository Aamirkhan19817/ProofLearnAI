import type {
  ProofLearnDatabase,
  Submission,
  SimilarityReport,
  VivaSession,
  UnderstandingScore,
  QuizAttempt,
} from "@/types/database";
import { chunkMaterialText } from "@/lib/documents/parser";
import { runSimilarityAnalysis } from "@/lib/similarity/engine";
import { calculateUnderstandingScore } from "@/lib/understanding/calculator";

export function buildSeedDatabase(): ProofLearnDatabase {
  const now = new Date("2026-12-14T18:00:00.000Z");
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400_000).toISOString();

  const teacherId = "user-teacher-1";
  const adminId = "user-admin-1";
  const classId = "class-cs401-a";

  const students = [
    { id: "stu-01", name: "Ayesha Siddiqui", roll: "F23-CS-001", email: "ayesha.siddiqui@nutech.edu.pk", initials: "AS" },
    { id: "stu-02", name: "Hamza Raza", roll: "F23-CS-002", email: "hamza.raza@nutech.edu.pk", initials: "HR" },
    { id: "stu-03", name: "Usman Farooq", roll: "F23-CS-003", email: "usman.farooq@nutech.edu.pk", initials: "UF" },
    { id: "stu-04", name: "Bilal Ahmed", roll: "F23-CS-004", email: "bilal.ahmed@nutech.edu.pk", initials: "BA" },
    { id: "stu-05", name: "Saadullah Shah", roll: "F23-CS-005", email: "saadullah.shah@nutech.edu.pk", initials: "SS" },
    { id: "stu-06", name: "Zainab Fatima", roll: "F23-CS-006", email: "zainab.fatima@nutech.edu.pk", initials: "ZF" },
    { id: "stu-07", name: "Hira Tariq", roll: "F23-CS-007", email: "hira.tariq@nutech.edu.pk", initials: "HT" },
    { id: "stu-08", name: "Maham Khan", roll: "F23-CS-008", email: "maham.khan@nutech.edu.pk", initials: "MK" },
    { id: "stu-09", name: "Amina Bibi", roll: "F23-CS-009", email: "amina.bibi@nutech.edu.pk", initials: "AB" },
    { id: "stu-10", name: "Danish Ali", roll: "F23-CS-010", email: "danish.ali@nutech.edu.pk", initials: "DA" },
    { id: "stu-11", name: "Sanaullah Malik", roll: "F23-CS-011", email: "sanaullah.malik@nutech.edu.pk", initials: "SM" },
    { id: "stu-12", name: "Eman Noor", roll: "F23-CS-012", email: "eman.noor@nutech.edu.pk", initials: "EN" },
  ];

  const profiles = [
    {
      id: teacherId,
      email: "tariq.mehmood@nutech.edu.pk",
      full_name: "Dr. Tariq Mehmood",
      role: "teacher" as const,
      department: "Department of Cyber Security",
      institution: "NUTECH Islamabad",
      approved: true,
      avatar_initials: "TM",
      preferred_lang: "en" as const,
      created_at: hoursAgo(720),
    },
    {
      id: adminId,
      email: "admin@nutech.edu.pk",
      full_name: "Engr. Kamran Qureshi",
      role: "admin" as const,
      department: "Academic IT & LMS Office",
      institution: "NUTECH Islamabad",
      approved: true,
      avatar_initials: "KQ",
      preferred_lang: "en" as const,
      created_at: hoursAgo(900),
    },
    ...students.map((s) => ({
      id: s.id,
      email: s.email,
      full_name: s.name,
      role: "student" as const,
      roll_number: s.roll,
      department: "BS Cyber Security",
      institution: "NUTECH Islamabad",
      approved: true,
      avatar_initials: s.initials,
      preferred_lang: "en" as const,
      created_at: hoursAgo(600),
    })),
  ];

  const classrooms = [
    {
      id: classId,
      teacher_id: teacherId,
      name: "Cyber Security - Section A",
      course_code: "CS-401",
      semester: "Fall 2026",
      section: "A",
      description:
        "Core undergraduate course covering Applied Cryptography, Network Defense, Zero-Trust Architecture, and OWASP Web Security with Proof-of-Learning Viva assessments.",
      cover_color: "#1e3a8a",
      join_code: "NUTECH-CS401",
      archived: false,
      practice_mode_enabled: true,
      data_retention_days: 365,
      created_at: hoursAgo(650),
    },
  ];

  const enrollments = students.map((s, idx) => ({
    id: `enr-${idx + 1}`,
    classroom_id: classId,
    student_id: s.id,
    enrolled_at: hoursAgo(500 - idx * 4),
  }));

  // -------------------------------------------------------------------------
  // 3 REAL LECTURES + 1 ASSIGNMENT + 1 CODE LAB
  // -------------------------------------------------------------------------
  const lec1Text = `--- Page 1 ---
Symmetric Cryptography and AES-256
Symmetric encryption uses a single shared secret key for both encryption and decryption. The Advanced Encryption Standard (AES) operates on fixed 128-bit blocks with key sizes of 128, 192, or 256 bits. AES-GCM (Galois/Counter Mode) is preferred in modern systems because it provides authenticated encryption, guaranteeing both confidentiality and ciphertext integrity simultaneously.

--- Page 2 ---
Block Cipher Modes and IV Reuse Vulnerabilities
Electronic Codebook (ECB) mode encrypts identical plaintext blocks into identical ciphertext blocks, leaking structural patterns and must never be used for sensitive data. Cipher Block Chaining (CBC) and Counter (CTR) modes require an unpredictable or unique Initialization Vector (IV) or nonce. Reusing a nonce in AES-GCM catastrophically breaks confidentiality and allows an attacker to forge authentication tags.

--- Page 3 ---
Asymmetric Cryptography, RSA, and Hybrid TLS Handshake
Asymmetric cryptography separates keys into a public key (shared openly) and a private key (kept secret). RSA relies on the computational hardness of factoring large semiprime numbers, whereas Elliptic Curve Cryptography (ECC) achieves equivalent security with significantly smaller key sizes. In TLS 1.3, asymmetric key exchange (ECDHE) negotiates a temporary ephemeral session key providing Forward Secrecy, after which bulk traffic is encrypted rapidly with symmetric AES-GCM.

--- Page 4 ---
Cryptographic Hashing and Password Storage
Cryptographic hash functions such as SHA-256 are deterministic, one-way, and collision-resistant. However, fast hashes like SHA-256 must never be used directly to store user passwords because GPUs can brute-force billions of guesses per second. Instead, memory-hard password hashing algorithms like Argon2id or bcrypt combined with a unique per-user cryptographic salt must be used to defeat rainbow table and offline cracking attacks.`;

  const lec2Text = `--- Page 1 ---
Perimeter Firewalls vs Zero-Trust Architecture
Traditional campus networks relied on a castle-and-moat perimeter model where internal traffic was implicitly trusted once inside the corporate VPN or firewall. Zero-Trust Architecture (ZTA), formalized in NIST SP 800-207, eliminates implicit network trust under the core principle "Never Trust, Always Verify." Every user, device, and workload must be continuously authenticated and authorized before accessing any resource.

--- Page 2 ---
Micro-Segmentation and Least Privilege Access
Micro-segmentation divides the network into fine-grained isolated zones so that if an attacker compromises one student lab machine, lateral movement to the exam database or finance server is blocked. Combined with Principle of Least Privilege (PoLP) and Just-In-Time (JIT) administrative access, blast radius is drastically minimized compared to flat VLAN topologies.

--- Page 3 ---
Stateful Packet Inspection, IDS, and IPS
A stateless packet filter evaluates each IP packet header independently against static ACL rules (source IP, destination port, protocol). A stateful firewall tracks active TCP connection states (SYN, SYN-ACK, ESTABLISHED) to reject spoofed unsolicited packets. An Intrusion Detection System (IDS) monitors traffic passively and raises alerts, whereas an Intrusion Prevention System (IPS) sits inline to drop malicious payloads automatically.

--- Page 4 ---
Mutual TLS (mTLS) and Device Posture Verification
In a mature Zero-Trust campus deployment, internal microservices authenticate both client and server using Mutual TLS (mTLS) certificates issued by an internal Certificate Authority. Policy Decision Points (PDP) evaluate identity, multi-factor authentication (MFA), endpoint patch status, and behavioral risk before a Policy Enforcement Point (PEP) grants session access.`;

  const lec3Text = `--- Page 1 ---
OWASP Top 10 and Injection Flaws
SQL Injection (SQLi) occurs when untrusted user input is concatenated directly into a database query string, allowing an attacker to alter query logic, bypass login authentication, or exfiltrate tables. The primary defense against SQL Injection is Parameterized Queries (Prepared Statements), which strictly separate SQL code structure from user-supplied data values so the database parser never interprets input as executable SQL commands.

--- Page 2 ---
Cross-Site Scripting (XSS) and Content Security Policy
Cross-Site Scripting (XSS) injects malicious JavaScript into pages viewed by other users, enabling session cookie theft or unauthorized actions. Stored XSS persists in the database (such as a forum post), whereas Reflected XSS bounces off a URL parameter. Defenses include context-aware output encoding, HttpOnly and SameSite cookies, and a strict Content Security Policy (CSP) header blocking inline untrusted scripts.

--- Page 3 ---
Broken Access Control and IDOR
Broken Access Control is ranked #1 on the OWASP Top 10. A classic variant is Insecure Direct Object Reference (IDOR), where changing a numeric parameter like /api/grades?student_id=104 lets a user view another student's private marks. Prevention requires enforcing server-side authorization checks on every request (and Row Level Security in Postgres) rather than trusting client-side UI hiding.

--- Page 4 ---
Cross-Site Request Forgery (CSRF) and Secure Session Management
CSRF tricks an authenticated user's browser into submitting an unintended state-changing request to a trusted site. Mitigations include SameSite=Lax or Strict cookies and cryptographically random anti-CSRF synchronizer tokens. Secure session management also demands regenerating session IDs after login to prevent Session Fixation attacks.`;

  const materials = [
    {
      id: "mat-lec-1",
      classroom_id: classId,
      type: "lecture" as const,
      title: "Lecture 1: Applied Cryptography (AES, RSA, TLS & Hashing)",
      description: "Covers symmetric vs asymmetric encryption, block cipher modes, TLS 1.3 forward secrecy, and secure password hashing with Argon2id.",
      file_name: "CS401_Lecture01_Cryptography.pdf",
      file_type: "application/pdf",
      raw_text: lec1Text,
      created_at: hoursAgo(320),
    },
    {
      id: "mat-lec-2",
      classroom_id: classId,
      type: "lecture" as const,
      title: "Lecture 2: Network Defense, Firewalls & Zero-Trust Architecture",
      description: "NIST SP 800-207 Zero-Trust principles, micro-segmentation, stateful firewalls vs IDS/IPS, and mTLS device posture verification.",
      file_name: "CS401_Lecture02_ZeroTrust_NetworkDefense.pdf",
      file_type: "application/pdf",
      raw_text: lec2Text,
      created_at: hoursAgo(240),
    },
    {
      id: "mat-lec-3",
      classroom_id: classId,
      type: "lecture" as const,
      title: "Lecture 3: Web Security — OWASP Top 10, SQLi, XSS & IDOR",
      description: "Parameterized queries, context-aware output encoding, Content Security Policy, Row Level Security against IDOR, and CSRF defense.",
      file_name: "CS401_Lecture03_OWASP_WebSecurity.pdf",
      file_type: "application/pdf",
      raw_text: lec3Text,
      created_at: hoursAgo(140),
    },
    {
      id: "mat-asgn-1",
      classroom_id: classId,
      type: "assignment" as const,
      title: "Assignment 1: Zero-Trust Security Architecture for NUTECH Campus",
      description:
        "Design a practical Zero-Trust migration plan for a Pakistani university network (student labs, exam portal, LMS database). Address identity/MFA, micro-segmentation, mTLS, and cost-effective rollout. Note: Every submission triggers a personalized 4-question Viva check contributing 50% to your Understanding Score.",
      file_name: "Assignment01_ZeroTrust_Brief.docx",
      file_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      raw_text:
        "Design a Zero-Trust migration roadmap for a university campus. Include: (1) Why castle-and-moat VPN fails against lateral movement, (2) Micro-segmentation zones for Student Wi-Fi, Faculty, and Exam DB, (3) Identity & mTLS enforcement using Policy Decision/Enforcement Points, and (4) Budget-conscious phased rollout.",
      due_at: daysFromNow(2),
      total_marks: 100,
      late_policy: "allow_flagged" as const,
      viva_mode: "written" as const,
      viva_weight: 50,
      gap_threshold: 40,
      created_at: hoursAgo(110),
    },
    {
      id: "mat-lab-1",
      classroom_id: classId,
      type: "lab" as const,
      title: "Lab 2: Python TCP Port Scanner & Banner Inspector",
      description:
        "Implement a multi-threaded Python TCP port scanner with explicit socket timeouts, safe rate limiting, and banner grabbing restricted to authorized lab subnets (127.0.0.1 / 192.168.56.0/24). Submit your .py source file.",
      file_name: "Lab02_PortScanner_Instructions.txt",
      file_type: "text/plain",
      raw_text:
        "Write a Python script using socket and concurrent.futures.ThreadPoolExecutor to scan ports 20-1024 on an authorized localhost target, handle ConnectionRefusedError and socket.timeout cleanly, and print open services.",
      due_at: daysFromNow(4),
      total_marks: 50,
      late_policy: "deduct_10" as const,
      viva_mode: "voice" as const,
      viva_weight: 50,
      gap_threshold: 40,
      created_at: hoursAgo(72),
    },
  ];

  const material_chunks = materials.flatMap((m) => chunkMaterialText(m.id, m.raw_text));

  // -------------------------------------------------------------------------
  // 12 REALISTIC ASSIGNMENT SUBMISSIONS (Genuine + 2 Copy Cases + 1 AI Gap Flag!)
  // -------------------------------------------------------------------------
  const copyCaseBaseText = `Campus networks in Pakistan traditionally rely on a single perimeter firewall separating university Wi-Fi from the internet. Once a student laptop joins the internal VLAN, it can frequently probe administrative servers or exam databases without secondary verification. Moving to Zero-Trust Architecture eliminates this implicit trust by requiring explicit identity and device posture verification on every connection.

For our campus micro-segmentation plan, we partition the infrastructure into four strict zones: Student Lab Zone, Faculty Zone, LMS Application Zone, and Isolated Exam Database Zone. East-west traffic between the Student Lab Zone and Exam Database Zone is denied by default at internal firewalls. Only authenticated faculty workstations passing patch compliance checks can reach grading endpoints through a Policy Enforcement Point.

To protect credential theft, we enforce FIDO2 or TOTP multi-factor authentication alongside short-lived mTLS certificates for internal API services. Rather than replacing every switch immediately, the university can deploy an open-source reverse proxy and identity provider in Phase 1 to protect the exam portal within a tight HEC budget.`;

  const copyCaseNearDuplicateText = `Campus networks in Pakistan traditionally rely on a single perimeter firewall separating university Wi-Fi from the internet. Once a student laptop joins the internal VLAN, it can frequently probe administrative servers or exam databases without secondary verification. Moving to Zero-Trust Architecture eliminates this implicit trust by requiring explicit identity and device posture verification on every request.

For our campus micro-segmentation plan, we divide the infrastructure into four strict zones: Student Lab Zone, Faculty Zone, LMS Application Zone, and Isolated Exam Database Zone. East-west traffic between the Student Lab Zone and Exam Database Zone is blocked by default at internal firewalls. Only authenticated faculty workstations passing patch compliance checks can access grading endpoints through a Policy Enforcement Point.

To prevent credential theft, we require TOTP multi-factor authentication along with short-lived mTLS certificates for internal API services. Rather than upgrading every switch immediately, the university can deploy an open-source reverse proxy and identity provider in Phase 1 to secure the exam portal within a tight university budget.`;

  const usmanAiPolishedText = `In today's digital landscape, adopting a comprehensive framework for Zero-Trust Architecture (ZTA) aligned with NIST SP 800-207 is of paramount importance for modern higher-education institutions. Furthermore, traditional perimeter-centric defense paradigms suffer from inherent structural vulnerabilities, as implicit internal trust facilitates rapid lateral movement following initial endpoint compromise.

Moreover, a holistic approach to micro-segmentation seamlessly integrates Software-Defined Perimeters (SDP) with granular Policy Decision Points (PDP) and Policy Enforcement Points (PEP). By decoupling network location from authorization entitlements, every API call between student portals, registrar microservices, and assessment databases is cryptographically attested via Mutual TLS (mTLS) using short-lived X.509 SPIFFE workload identities.

In conclusion, this multifaceted and robust architecture guarantees continuous adaptive risk evaluation, deterministic least-privilege enforcement, and zero implicit trust across hybrid campus workloads while maintaining operational resilience against advanced persistent threats.`;

  const submissionPayloads: Array<{
    studentId: string;
    fileName: string;
    text: string;
    assignmentMarks: number;
    vivaPct: number | null; // null = pending viva (for Hamza demo!)
    vivaMode?: "written" | "voice" | "live";
    hoursAgoSubmitted: number;
    isLate?: boolean;
  }> = [
    {
      studentId: "stu-01", // Ayesha: Strong genuine
      fileName: "Ayesha_F23CS001_ZeroTrust_NUTECH.pdf",
      text: `At NUTECH, our current campus Wi-Fi shares broadcast domains across several lab floors. If a single lab PC catches ransomware from a USB drive, an attacker can scan port 5432 on the internal exam server. Under Zero-Trust (NIST SP 800-207), I designed three isolated VLANs backed by WireGuard tunnels and an internal Keycloak Identity Provider.\n\nInstead of trusting IP ranges, the Policy Enforcement Point checks two signals before allowing access to the gradebook API: valid TOTP MFA session plus an updated OS patch certificate. I chose Keycloak and Nginx mTLS because commercial ZTNA appliances exceed Pakistani university IT budgets, giving us 80% of the risk reduction at near-zero licensing cost.\n\nIn Phase 1 (first 30 days), we lock down the Exam Portal and LMS database with mTLS and block all direct SSH from student subnets. Phase 2 introduces automated SIEM alerting on impossible-travel logins and anomalous port scans.`,
      assignmentMarks: 90,
      vivaPct: 88,
      hoursAgoSubmitted: 38,
    },
    {
      studentId: "stu-02", // Hamza: Default Demo Student — Viva READY to take live!
      fileName: "Hamza_F23CS002_Campus_ZeroTrust.docx",
      text: `To replace NUTECH's perimeter-only firewall model, my Zero-Trust proposal starts by isolating the Exam Database and Student LMS into dedicated micro-segments that reject all unsolicited east-west connections. Even if an attacker compromises a computer in Lab 3, lateral movement to faculty systems is stopped because stateful internal firewalls enforce default-deny policies.\n\nFor authentication, I propose mandatory TOTP MFA for faculty and admin accounts paired with short-lived Mutual TLS (mTLS) certificates issued by an internal Certificate Authority for backend services. A Policy Decision Point evaluates user role, MFA freshness, and endpoint antivirus posture before granting least-privilege access.\n\nTo stay practical on a local university budget, Phase 1 focuses purely on the high-value Exam Portal using open-source Envoy proxy and PostgreSQL Row Level Security, avoiding expensive hardware forklift upgrades.`,
      assignmentMarks: 86,
      vivaPct: null, // Ready for live demo Viva!
      hoursAgoSubmitted: 26,
    },
    {
      studentId: "stu-03", // Usman Farooq: GAP FLAG CASE (92% written, 28% viva -> 64pt gap!)
      fileName: "Usman_F23CS003_ZeroTrust_Architecture.pdf",
      text: usmanAiPolishedText,
      assignmentMarks: 92,
      vivaPct: 28,
      hoursAgoSubmitted: 42,
    },
    {
      studentId: "stu-04", // Bilal Ahmed: Copy Case A
      fileName: "Bilal_F23CS004_ZTA_Report.docx",
      text: copyCaseBaseText,
      assignmentMarks: 74,
      vivaPct: 54,
      hoursAgoSubmitted: 31,
    },
    {
      studentId: "stu-05", // Saadullah Shah
      fileName: "Saadullah_F23CS005_ZeroTrust.pdf",
      text: `My report examines why campus VPNs fail once a student laptop is infected. Using Zero-Trust principles, every connection to the LMS must re-verify identity and device health. I split the campus into Guest Wi-Fi, Student Labs, Faculty, and Core Servers, placing a stateful inspection firewall between every tier.\n\nFaculty grading endpoints require MFA plus mTLS client certificates. Logs from the Policy Enforcement Point feed into an open-source Wazuh IDS so admins detect brute-force attempts early.`,
      assignmentMarks: 78,
      vivaPct: 72,
      hoursAgoSubmitted: 29,
    },
    {
      studentId: "stu-06", // Zainab Fatima: Strong genuine
      fileName: "Zainab_F23CS006_ZeroTrust_Design.pdf",
      text: `A realistic Zero-Trust architecture for a Pakistani university must balance strict security with unreliable local bandwidth and older lab hardware. My design introduces a lightweight Identity-Aware Proxy in front of the student portal and exam APIs so legacy apps gain MFA and continuous session verification without full code rewrites.\n\nMicro-segmentation enforces strict east-west filtering: student lab machines can only reach DNS, HTTPS proxy, and Git mirrors, never administrative SSH or database ports. Just-In-Time (JIT) elevation limits sysadmin privileges to 2-hour ticketed windows, reducing stolen credential blast radius.`,
      assignmentMarks: 94,
      vivaPct: 91,
      hoursAgoSubmitted: 35,
    },
    {
      studentId: "stu-07", // Hira Tariq
      fileName: "Hira_F23CS007_ZeroTrust_Campus.docx",
      text: `Zero-Trust removes the assumption that internal campus IP addresses are safe. My implementation groups devices by trust tier: unmanaged student phones stay on an internet-only VLAN, while managed faculty laptops use 802.1X certificates and mTLS to reach grading servers.\n\nI also added parameterized database queries and Postgres Row Level Security so even if a web node is compromised, an attacker cannot dump other classes' marks.`,
      assignmentMarks: 84,
      vivaPct: 80,
      hoursAgoSubmitted: 22,
    },
    {
      studentId: "stu-08", // Maham Khan
      fileName: "Maham_F23CS008_ZTA_Migration.pdf",
      text: `Instead of buying proprietary ZTNA tools, our campus can adopt Zero-Trust incrementally in three semesters. Semester 1 deploys MFA across faculty email and LMS logins and rotates default router credentials. Semester 2 introduces micro-segmentation between student labs and administrative servers with stateful packet inspection.\n\nSemester 3 adds mTLS service-to-service encryption and continuous device posture verification before issuing short-lived OAuth tokens.`,
      assignmentMarks: 88,
      vivaPct: 85,
      hoursAgoSubmitted: 40,
    },
    {
      studentId: "stu-09", // Amina Bibi — Modest English polish, strong genuine understanding!
      fileName: "Amina_F23CS009_ZeroTrust_Plan.txt",
      text: `In university network, normally firewall only checks outside traffic. If someone connects infected USB inside CS lab, they can reach exam server easily. Zero-Trust means never trust inside or outside without checking identity every time.\n\nWe should make separate network zones for students, teachers, and exam database. Teacher login needs OTP code (MFA) and certificate check (mTLS). Database server only talks to LMS app, not directly to student computers. This stops lateral movement even on low budget.`,
      assignmentMarks: 76,
      vivaPct: 89,
      hoursAgoSubmitted: 19,
    },
    {
      studentId: "stu-10", // Danish Ali: Copy Case B (matches Bilal Ahmed ~84%!)
      fileName: "Danish_F23CS010_ZTA_Assignment1.docx",
      text: copyCaseNearDuplicateText,
      assignmentMarks: 72,
      vivaPct: 46,
      hoursAgoSubmitted: 18,
      isLate: false,
    },
    {
      studentId: "stu-11", // Sanaullah Malik
      fileName: "Sanaullah_F23CS011_ZeroTrust.pdf",
      text: `To harden the campus network against insider threats and compromised lab PCs, my proposal implements NIST SP 800-207 Policy Decision Points paired with VLAN micro-segmentation. Every student and faculty endpoint authenticates via RADIUS/802.1X before getting network access.\n\nInternal exam microservices require Mutual TLS with automated 24-hour certificate rotation, ensuring stolen keys expire quickly and cannot be replayed across semesters.`,
      assignmentMarks: 82,
      vivaPct: 79,
      hoursAgoSubmitted: 25,
    },
    {
      studentId: "stu-12", // Eman Noor
      fileName: "Eman_F23CS012_ZeroTrust_Report.pdf",
      text: `Zero-Trust Architecture replaces static perimeter trust with continuous verification of user identity, device health, and request context. For NUTECH, I propose deploying an internal Certificate Authority for mTLS, isolating the database subnet with default-deny ACLs, and running an inline IPS to drop SQL injection and port-scanning signatures.\n\nBy phasing deployment starting with the Exam Controller office, the university achieves immediate risk reduction without disrupting daily student labs.`,
      assignmentMarks: 89,
      vivaPct: 86,
      hoursAgoSubmitted: 21,
    },
  ];

  const submissions: Submission[] = submissionPayloads.map((p, idx) => {
    const subId = `sub-asgn1-${idx + 1}`;
    return {
      id: subId,
      material_id: "mat-asgn-1",
      classroom_id: classId,
      student_id: p.studentId,
      version: 1,
      file_name: p.fileName,
      file_type: p.fileName.endsWith(".pdf") ? "application/pdf" : "text/plain",
      extracted_text: p.text,
      is_code: false,
      submitted_at: hoursAgo(p.hoursAgoSubmitted),
      is_late: Boolean(p.isLate),
      status: p.vivaPct === null ? "viva_pending" : "graded",
      assignment_marks: p.assignmentMarks,
      max_marks: 100,
      teacher_feedback:
        p.studentId === "stu-03"
          ? "Written document is very polished, but Viva revealed a major understanding gap. Please attend office hours on Tuesday."
          : p.studentId === "stu-04" || p.studentId === "stu-10"
          ? "High textual overlap detected with another submission. Review flagged sections in viva debrief."
          : p.vivaPct !== null
          ? "Well-grounded understanding demonstrated in both report and Viva check."
          : undefined,
      versions: [
        {
          id: `ver-${subId}-1`,
          submission_id: subId,
          version: 1,
          file_name: p.fileName,
          extracted_text: p.text,
          submitted_at: hoursAgo(p.hoursAgoSubmitted),
        },
      ],
    };
  });

  // Add 2 Code Lab Submissions (including a code variable-renaming similarity match!)
  submissions.push(
    {
      id: "sub-lab1-1",
      material_id: "mat-lab-1",
      classroom_id: classId,
      student_id: "stu-01",
      version: 1,
      file_name: "ayesha_port_scanner.py",
      file_type: "text/x-python",
      is_code: true,
      extracted_text: `import socket
from concurrent.futures import ThreadPoolExecutor

def scan_port(target_host, port_num):
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.settimeout(0.6)
    try:
        result = sock.connect_ex((target_host, port_num))
        if result == 0:
            try:
                sock.sendall(b"HEAD / HTTP/1.0\\r\\n\\r\\n")
                banner = sock.recv(128).decode("utf-8", errors="ignore").strip()
            except Exception:
                banner = "no-banner"
            return (port_num, True, banner)
    except socket.timeout:
        return (port_num, False, "timeout")
    finally:
        sock.close()
    return (port_num, False, "")

def run_authorized_scan(host="127.0.0.1"):
    with ThreadPoolExecutor(max_workers=20) as pool:
        results = pool.map(lambda p: scan_port(host, p), range(20, 1025))
    return [r for r in results if r[1]]`,
      submitted_at: hoursAgo(14),
      is_late: false,
      status: "graded",
      assignment_marks: 47,
      max_marks: 50,
      versions: [
        {
          id: "ver-sub-lab1-1-1",
          submission_id: "sub-lab1-1",
          version: 1,
          file_name: "ayesha_port_scanner.py",
          extracted_text: "Python scanner v1",
          submitted_at: hoursAgo(14),
        },
      ],
    },
    {
      id: "sub-lab1-2",
      material_id: "mat-lab-1",
      classroom_id: classId,
      student_id: "stu-04",
      version: 1,
      file_name: "bilal_scanner_lab2.py",
      file_type: "text/x-python",
      is_code: true,
      extracted_text: `import socket
from concurrent.futures import ThreadPoolExecutor

def check_single_port(ip_addr, p_id):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(0.6)
    try:
        code = s.connect_ex((ip_addr, p_id))
        if code == 0:
            try:
                s.sendall(b"HEAD / HTTP/1.0\\r\\n\\r\\n")
                info = s.recv(128).decode("utf-8", errors="ignore").strip()
            except Exception:
                info = "empty"
            return (p_id, True, info)
    except socket.timeout:
        return (p_id, False, "timeout")
    finally:
        s.close()
    return (p_id, False, "")

def start_scan(target="127.0.0.1"):
    with ThreadPoolExecutor(max_workers=20) as executor:
        output = executor.map(lambda x: check_single_port(target, x), range(20, 1025))
    return [item for item in output if item[1]]`,
      submitted_at: hoursAgo(10),
      is_late: false,
      status: "viva_pending",
      assignment_marks: 38,
      max_marks: 50,
      versions: [
        {
          id: "ver-sub-lab1-2-1",
          submission_id: "sub-lab1-2",
          version: 1,
          file_name: "bilal_scanner_lab2.py",
          extracted_text: "Python scanner v1",
          submitted_at: hoursAgo(10),
        },
      ],
    }
  );

  // -------------------------------------------------------------------------
  // RUN REAL IN-HOUSE SIMILARITY ENGINE ON ALL SEEDED SUBMISSIONS
  // -------------------------------------------------------------------------
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const similarity_reports: SimilarityReport[] = [];

  for (const sub of submissions) {
    const peerTargets = submissions
      .filter((other) => other.material_id === sub.material_id && other.id !== sub.id)
      .map((other) => ({
        id: other.id,
        label: `${studentMap.get(other.student_id)?.name ?? "Student"} (${other.file_name})`,
        studentName: studentMap.get(other.student_id)?.name,
        text: other.extracted_text,
        isSubmission: true,
      }));

    const lectureTargets = materials
      .filter((m) => m.type === "lecture")
      .map((m) => ({
        id: m.id,
        label: `Course Material: ${m.title}`,
        text: m.raw_text,
        isSubmission: false,
      }));

    const reportId = `sim-rep-${sub.id}`;
    const analysis = runSimilarityAnalysis(
      reportId,
      sub.extracted_text,
      [...peerTargets, ...lectureTargets],
      sub.is_code
    );

    similarity_reports.push({
      id: reportId,
      material_id: sub.material_id,
      submission_id: sub.id,
      max_similarity: analysis.maxSimilarity,
      ai_likelihood_signal: analysis.aiLikelihood.signal,
      ai_likelihood_note: analysis.aiLikelihood.note,
      matches: analysis.matches,
      created_at: sub.submitted_at,
    });
  }

  // -------------------------------------------------------------------------
  // VIVA SESSIONS & UNDERSTANDING SCORES
  // -------------------------------------------------------------------------
  const viva_sessions: VivaSession[] = [];
  const understanding_scores: UnderstandingScore[] = [];

  submissionPayloads.forEach((p, idx) => {
    const subId = `sub-asgn1-${idx + 1}`;
    const sessId = `viva-asgn1-${idx + 1}`;
    const isUsman = p.studentId === "stu-03";
    const isHamza = p.studentId === "stu-02";

    if (isHamza) {
      // Pre-generate personalized questions ready for Hamza to take LIVE during the hackathon demo!
      viva_sessions.push({
        id: sessId,
        submission_id: subId,
        material_id: "mat-asgn-1",
        classroom_id: classId,
        student_id: p.studentId,
        mode: "written",
        status: "ready",
        overall_score: 0,
        max_score: 100,
        confidence: 0,
        how_to_improve: "",
        anti_cheat_violations: 0,
        questions: [
          {
            id: `${sessId}-q1`,
            session_id: sessId,
            order_index: 0,
            question_text:
              "In Paragraph 1 of your submission, you proposed isolating the Exam Database and LMS to block unsolicited east-west connections. If a student workstation in Lab 3 is compromised, explain step-by-step what prevents the attacker from reaching the Exam Database.",
            tests_section: "Paragraph 1 — Micro-segmentation & Lateral Movement",
            submission_excerpt:
              "isolating the Exam Database and Student LMS into dedicated micro-segments that reject all unsolicited east-west connections.",
            expected_points: [
              "Default-deny east-west stateful firewall rule",
              "No implicit internal VLAN trust",
              "Blocks lateral movement from Lab 3 subnet",
            ],
            rubric: "Award full marks if student clearly explains default-deny internal segmentation and stateful filtering.",
            difficulty: "medium",
            max_marks: 25,
          },
          {
            id: `${sessId}-q2`,
            session_id: sessId,
            order_index: 1,
            question_text:
              "In Paragraph 2, you combined TOTP MFA for faculty with short-lived Mutual TLS (mTLS) certificates for backend services. Why did you use mTLS instead of standard one-way TLS between internal services?",
            tests_section: "Paragraph 2 — Mutual TLS & Internal CA",
            submission_excerpt:
              "paired with short-lived Mutual TLS (mTLS) certificates issued by an internal Certificate Authority for backend services.",
            expected_points: [
              "mTLS authenticates both client and server",
              "Prevents rogue internal service impersonation",
              "Short-lived certificates limit stolen key exposure",
            ],
            rubric: "Full marks for distinguishing mutual authentication from server-only TLS.",
            difficulty: "hard",
            max_marks: 25,
          },
          {
            id: `${sessId}-q3`,
            session_id: sessId,
            order_index: 2,
            question_text:
              "You mentioned that a Policy Decision Point checks user role, MFA freshness, and endpoint antivirus posture. What should happen if a professor enters the right password and OTP, but their laptop has an unpatched critical OS vulnerability?",
            tests_section: "Paragraph 2 — Policy Decision Point & Posture",
            submission_excerpt:
              "A Policy Decision Point evaluates user role, MFA freshness, and endpoint antivirus posture before granting least-privilege access.",
            expected_points: [
              "Access denied or restricted to quarantine/remediation",
              "Identity alone is insufficient under Zero-Trust",
            ],
            rubric: "Tests understanding of continuous posture evaluation beyond login credentials.",
            difficulty: "medium",
            max_marks: 25,
          },
          {
            id: `${sessId}-q4`,
            session_id: sessId,
            order_index: 3,
            question_text:
              "In Paragraph 3, you chose Envoy proxy + PostgreSQL Row Level Security for Phase 1 to fit a Pakistani university budget. What specific web vulnerability from Lecture 3 does Row Level Security help stop even if an API bug exists?",
            tests_section: "Paragraph 3 — Budget Phase 1 & Defense-in-Depth",
            submission_excerpt:
              "Phase 1 focuses purely on the high-value Exam Portal using open-source Envoy proxy and PostgreSQL Row Level Security",
            expected_points: [
              "Broken Access Control / IDOR",
              "Database-level enforcement prevents cross-student data leaks",
            ],
            rubric: "Connects architectural choice to IDOR / Broken Access Control defense.",
            difficulty: "easy",
            max_marks: 25,
          },
        ],
        answers: [],
        integrity_events: [],
      });
      return;
    }

    const vivaScore = p.vivaPct ?? 75;
    const q1Score = Math.round((vivaScore / 100) * 25 * 10) / 10;
    const q2Score = Math.round((vivaScore / 100) * 25 * 10) / 10;
    const q3Score = Math.round((vivaScore / 100) * 25 * 10) / 10;
    const q4Score = Math.round((vivaScore / 100) * 25 * 10) / 10;

    const questions = isUsman
      ? [
          {
            id: `${sessId}-q1`,
            session_id: sessId,
            order_index: 0,
            question_text:
              'In Paragraph 2 of your submission, you proposed "short-lived X.509 SPIFFE workload identities" for mTLS between registrar microservices. In your own words, what is SPIFFE and how does it differ from a regular username/password?',
            tests_section: "Paragraph 2 — SPIFFE & mTLS",
            submission_excerpt:
              "cryptographically attested via Mutual TLS (mTLS) using short-lived X.509 SPIFFE workload identities.",
            expected_points: [
              "Standardized cryptographic workload identity format",
              "Automated short-lived X.509 certs instead of static secrets",
            ],
            rubric: "Student must explain SPIFFE/mTLS terminology used in their own report.",
            difficulty: "hard" as const,
            max_marks: 25,
          },
          {
            id: `${sessId}-q2`,
            session_id: sessId,
            order_index: 1,
            question_text:
              "You wrote about decoupling Policy Decision Points (PDP) from Policy Enforcement Points (PEP). In a campus LMS login request, which component actually blocks the packet and which component computes the policy verdict?",
            tests_section: "Paragraph 2 — PDP vs PEP",
            submission_excerpt:
              "seamlessly integrates Software-Defined Perimeters (SDP) with granular Policy Decision Points (PDP) and Policy Enforcement Points (PEP).",
            expected_points: [
              "PDP computes/evaluates the access decision",
              "PEP sits inline and enforces allow/deny",
            ],
            rubric: "Checks basic comprehension of NIST 800-207 terminology written by student.",
            difficulty: "medium" as const,
            max_marks: 25,
          },
          {
            id: `${sessId}-q3`,
            session_id: sessId,
            order_index: 2,
            question_text:
              "Why did you claim that perimeter-centric defense facilitates rapid lateral movement after an initial endpoint compromise? Give one concrete campus example.",
            tests_section: "Paragraph 1 — Lateral Movement",
            submission_excerpt:
              "implicit internal trust facilitates rapid lateral movement following initial endpoint compromise.",
            expected_points: [
              "Flat internal VLAN allows compromised PC to scan/reach exam servers",
              "Concrete example of internal attack path",
            ],
            rubric: "Tests whether student grasps lateral movement in practice.",
            difficulty: "easy" as const,
            max_marks: 25,
          },
          {
            id: `${sessId}-q4`,
            session_id: sessId,
            order_index: 3,
            question_text:
              "If NUTECH has limited IT staff and budget, which single piece of your proposed 'multifaceted architecture' would you deploy first and why?",
            tests_section: "Paragraph 3 — Practical Prioritization",
            submission_excerpt:
              "this multifaceted and robust architecture guarantees continuous adaptive risk evaluation",
            expected_points: ["Concrete phase-1 prioritization (MFA / Exam DB isolation)", "Budget justification"],
            rubric: "Tests real-world synthesis beyond textbook prose.",
            difficulty: "medium" as const,
            max_marks: 25,
          },
        ]
      : [
          {
            id: `${sessId}-q1`,
            session_id: sessId,
            order_index: 0,
            question_text:
              "Walk through how your micro-segmentation design stops an infected lab machine from reaching the exam database.",
            tests_section: "Section 1 — Micro-segmentation",
            submission_excerpt: p.text.slice(0, 145),
            expected_points: ["Isolated VLAN/zone", "Default-deny east-west traffic"],
            rubric: "Clear explanation aligned with submission.",
            difficulty: "medium" as const,
            max_marks: 25,
          },
          {
            id: `${sessId}-q2`,
            session_id: sessId,
            order_index: 1,
            question_text:
              "Why did you include MFA and mTLS together instead of relying only on strong passwords?",
            tests_section: "Section 2 — Identity & mTLS",
            submission_excerpt: p.text.slice(145, 290) || p.text.slice(0, 120),
            expected_points: ["MFA mitigates phished passwords", "mTLS verifies device/service identity"],
            rubric: "Accurate reasoning consistent with written work.",
            difficulty: "medium" as const,
            max_marks: 25,
          },
          {
            id: `${sessId}-q3`,
            session_id: sessId,
            order_index: 2,
            question_text:
              "What happens if an internal certificate is stolen in your proposed architecture?",
            tests_section: "Section 2 — Certificate Lifecycle",
            submission_excerpt: p.text.slice(0, 130),
            expected_points: ["Short-lived expiry / revocation", "Least-privilege limits blast radius"],
            rubric: "Demonstrates failure-mode reasoning.",
            difficulty: "hard" as const,
            max_marks: 25,
          },
          {
            id: `${sessId}-q4`,
            session_id: sessId,
            order_index: 3,
            question_text:
              "How does your phased rollout stay realistic for a Pakistani university budget?",
            tests_section: "Section 3 — Phased Deployment",
            submission_excerpt: p.text.slice(-150),
            expected_points: ["Open-source stack / prioritize exam portal first"],
            rubric: "Practical trade-off reasoning.",
            difficulty: "easy" as const,
            max_marks: 25,
          },
        ];

    const answers = isUsman
      ? [
          {
            id: `${sessId}-a1`,
            session_id: sessId,
            question_id: `${sessId}-q1`,
            answer_text: "I think SPIFFE is like a firewall brand or maybe a faster password encryption tool, not 100% sure honestly.",
            transcript_source: "typed" as const,
            ai_score: 4,
            final_score: 4,
            max_marks: 25,
            evidence_quote: "I think SPIFFE is like a firewall brand or maybe a faster password encryption tool",
            consistency_rating: "inconsistent" as const,
            justification: "Student could not define SPIFFE or X.509 mTLS workload identities despite using advanced phrasing in their written report.",
            confidence: 0.94,
          },
          {
            id: `${sessId}-a2`,
            session_id: sessId,
            question_id: `${sessId}-q2`,
            answer_text: "PEP makes the policy rules and PDP installs them on the student browser? Wait maybe the opposite.",
            transcript_source: "typed" as const,
            ai_score: 6,
            final_score: 6,
            max_marks: 25,
            evidence_quote: "PEP makes the policy rules and PDP installs them on the student browser?",
            consistency_rating: "inconsistent" as const,
            justification: "Reversed PDP and PEP roles and guessed uncertainly; inconsistent with authoritative NIST SP 800-207 claims in submission.",
            confidence: 0.92,
          },
          {
            id: `${sessId}-a3`,
            session_id: sessId,
            question_id: `${sessId}-q3`,
            answer_text: "Lateral movement means hackers move sideways inside the Wi-Fi once they enter.",
            transcript_source: "typed" as const,
            ai_score: 11,
            final_score: 11,
            max_marks: 25,
            evidence_quote: "hackers move sideways inside the Wi-Fi once they enter.",
            consistency_rating: "partial" as const,
            justification: "Basic surface definition provided, but no concrete campus attack path or mitigation link.",
            confidence: 0.87,
          },
          {
            id: `${sessId}-a4`,
            session_id: sessId,
            question_id: `${sessId}-q4`,
            answer_text: "We should just buy the best AI security software first to protect everything automatically.",
            transcript_source: "typed" as const,
            ai_score: 7,
            final_score: 7,
            max_marks: 25,
            evidence_quote: "just buy the best AI security software first to protect everything automatically.",
            consistency_rating: "inconsistent" as const,
            justification: "Generic answer disconnected from the submitted architecture and campus budget constraints.",
            confidence: 0.91,
          },
        ]
      : [
          {
            id: `${sessId}-a1`,
            session_id: sessId,
            question_id: `${sessId}-q1`,
            answer_text: "By isolating student labs into their own VLAN with default-deny east-west firewall rules, infected lab PCs cannot open TCP connections to the exam DB subnet.",
            transcript_source: "typed" as const,
            ai_score: q1Score,
            final_score: q1Score,
            max_marks: 25,
            evidence_quote: "isolating student labs into their own VLAN with default-deny east-west firewall rules",
            consistency_rating: vivaScore >= 70 ? ("consistent" as const) : ("partial" as const),
            justification: "Consistent with submitted micro-segmentation section.",
            confidence: 0.89,
          },
          {
            id: `${sessId}-a2`,
            session_id: sessId,
            question_id: `${sessId}-q2`,
            answer_text: "MFA protects user logins if passwords are phished, while mTLS verifies that both client and backend services present valid certificates.",
            transcript_source: "typed" as const,
            ai_score: q2Score,
            final_score: q2Score,
            max_marks: 25,
            evidence_quote: "MFA protects user logins if passwords are phished, while mTLS verifies both client and backend",
            consistency_rating: vivaScore >= 70 ? ("consistent" as const) : ("partial" as const),
            justification: "Accurate differentiation of user MFA vs service mTLS.",
            confidence: 0.9,
          },
          {
            id: `${sessId}-a3`,
            session_id: sessId,
            question_id: `${sessId}-q3`,
            answer_text: "Short-lived certificate expiration and revocation lists restrict how long a leaked key works, and least privilege limits which endpoints it can call.",
            transcript_source: "typed" as const,
            ai_score: q3Score,
            final_score: q3Score,
            max_marks: 25,
            evidence_quote: "Short-lived certificate expiration and revocation lists restrict how long a leaked key works",
            consistency_rating: vivaScore >= 70 ? ("consistent" as const) : ("partial" as const),
            justification: "Demonstrated strong failure-mode reasoning.",
            confidence: 0.86,
          },
          {
            id: `${sessId}-a4`,
            session_id: sessId,
            question_id: `${sessId}-q4`,
            answer_text: "Starting with open-source reverse proxy + MFA on the Exam Portal protects the crown jewels immediately without costly hardware replacement.",
            transcript_source: "typed" as const,
            ai_score: q4Score,
            final_score: q4Score,
            max_marks: 25,
            evidence_quote: "open-source reverse proxy + MFA on the Exam Portal protects the crown jewels immediately",
            consistency_rating: vivaScore >= 70 ? ("consistent" as const) : ("partial" as const),
            justification: "Aligned directly with the student's phased rollout section.",
            confidence: 0.88,
          },
        ];

    viva_sessions.push({
      id: sessId,
      submission_id: subId,
      material_id: "mat-asgn-1",
      classroom_id: classId,
      student_id: p.studentId,
      mode: "written",
      status: "evaluated",
      started_at: hoursAgo(p.hoursAgoSubmitted - 2),
      completed_at: hoursAgo(p.hoursAgoSubmitted - 1.8),
      overall_score: vivaScore,
      max_score: 100,
      confidence: isUsman ? 0.91 : 0.88,
      how_to_improve: isUsman
        ? "Major gap between written submission and viva answers. Re-study Lecture 2 (NIST SP 800-207 PDP/PEP and mTLS) and schedule a 10-minute walkthrough with Dr. Tariq."
        : "Good alignment with your written submission. Practice defending failure-mode scenarios aloud for even stronger technical mastery.",
      anti_cheat_violations: 0,
      questions,
      answers,
      integrity_events: [],
    });

    const calc = calculateUnderstandingScore({
      assignmentScorePct: p.assignmentMarks,
      vivaScorePct: vivaScore,
      assignmentWeight: 50,
      vivaWeight: 50,
      gapThreshold: 40,
    });

    understanding_scores.push({
      id: `und-asgn1-${idx + 1}`,
      submission_id: subId,
      material_id: "mat-asgn-1",
      classroom_id: classId,
      student_id: p.studentId,
      assignment_score_pct: p.assignmentMarks,
      viva_score_pct: vivaScore,
      assignment_weight: 50,
      viva_weight: 50,
      combined_score_pct: calc.combinedScorePct,
      gap_points: calc.gapPoints,
      gap_flagged: calc.gapFlagged,
      gap_explanation: calc.gapExplanation,
      teacher_reviewed: !calc.gapFlagged,
      teacher_note: isUsman
        ? "Flagged for friendly 1-on-1 understanding review — not an automatic penalty."
        : undefined,
      updated_at: hoursAgo(p.hoursAgoSubmitted - 1.7),
    });
  });

  // -------------------------------------------------------------------------
  // QUIZZES + QUESTION BANK + ATTEMPTS (including Tab-Switch Auto-Submit!)
  // -------------------------------------------------------------------------
  const quiz1Questions = [
    {
      id: "q1-1",
      quiz_id: "quiz-1",
      order_index: 0,
      question_text: "Why is AES-GCM preferred over AES-ECB in modern network protocols?",
      type: "mcq" as const,
      options: [
        "AES-GCM provides authenticated encryption (confidentiality + integrity) and avoids leaking plaintext block patterns.",
        "AES-ECB requires a 4096-bit RSA key while AES-GCM needs no key.",
        "AES-GCM skips initialization vectors completely so nonces can be reused safely.",
        "AES-ECB cannot encrypt files larger than 128 bits.",
      ],
      correct_answer:
        "AES-GCM provides authenticated encryption (confidentiality + integrity) and avoids leaking plaintext block patterns.",
      model_answer:
        "AES-GCM delivers both confidentiality and integrity via an authentication tag, whereas ECB leaks structural patterns across identical plaintext blocks.",
      rubric: "2 marks for selecting the correct option.",
      marks: 2,
      difficulty: "easy" as const,
      topic_tag: "Symmetric Crypto",
      bloom_level: "Understand" as const,
      source_ref: {
        documentId: "mat-lec-1",
        documentTitle: "Lecture 1: Applied Cryptography",
        pageRef: "Page 1-2",
        snippet: "AES-GCM provides authenticated encryption... ECB encrypts identical plaintext blocks into identical ciphertext blocks.",
      },
    },
    {
      id: "q1-2",
      quiz_id: "quiz-1",
      order_index: 1,
      question_text: "Why must fast cryptographic hashes like SHA-256 NOT be used directly for storing user passwords?",
      type: "short" as const,
      correct_answer:
        "Fast hashes allow GPUs to brute-force billions of password guesses per second; memory-hard salted functions like Argon2id or bcrypt should be used instead.",
      model_answer:
        "SHA-256 is optimized for speed, letting attackers crack leaked password hashes rapidly on GPUs. Password storage requires a unique per-user salt plus a slow, memory-hard algorithm such as Argon2id or bcrypt.",
      rubric: "2 marks for explaining GPU brute-force speed risk; 2 marks for naming salt + Argon2id/bcrypt.",
      marks: 4,
      difficulty: "medium" as const,
      topic_tag: "Password Hashing",
      bloom_level: "Analyze" as const,
      source_ref: {
        documentId: "mat-lec-1",
        documentTitle: "Lecture 1: Applied Cryptography",
        pageRef: "Page 4",
        snippet: "fast hashes like SHA-256 must never be used directly... memory-hard password hashing algorithms like Argon2id or bcrypt combined with a unique salt",
      },
    },
    {
      id: "q1-3",
      quiz_id: "quiz-1",
      order_index: 2,
      question_text: "In Zero-Trust Architecture (NIST SP 800-207), once a user connects to the campus VPN, their internal traffic is implicitly trusted.",
      type: "true_false" as const,
      options: ["True", "False"],
      correct_answer: "False",
      model_answer: "False. Zero-Trust eliminates implicit network trust under 'Never Trust, Always Verify'.",
      rubric: "2 marks for selecting False.",
      marks: 2,
      difficulty: "easy" as const,
      topic_tag: "Zero-Trust",
      bloom_level: "Remember" as const,
      source_ref: {
        documentId: "mat-lec-2",
        documentTitle: "Lecture 2: Network Defense & Zero-Trust",
        pageRef: "Page 1",
        snippet: "Zero-Trust Architecture (ZTA), formalized in NIST SP 800-207, eliminates implicit network trust under the core principle Never Trust, Always Verify.",
      },
    },
    {
      id: "q1-4",
      quiz_id: "quiz-1",
      order_index: 3,
      question_text: "What is the primary architectural difference between an IDS and an IPS?",
      type: "mcq" as const,
      options: [
        "An IDS monitors traffic passively and raises alerts, whereas an IPS sits inline and can drop malicious traffic automatically.",
        "An IDS encrypts traffic with RSA while an IPS replaces DNS servers.",
        "An IPS only works on Wi-Fi networks and cannot inspect TCP headers.",
        "There is no functional difference; both only generate email logs.",
      ],
      correct_answer:
        "An IDS monitors traffic passively and raises alerts, whereas an IPS sits inline and can drop malicious traffic automatically.",
      model_answer: "IDS is passive detection & alerting; IPS operates inline for active blocking.",
      rubric: "2 marks for correct option.",
      marks: 2,
      difficulty: "medium" as const,
      topic_tag: "Firewalls & IDS/IPS",
      bloom_level: "Understand" as const,
      source_ref: {
        documentId: "mat-lec-2",
        documentTitle: "Lecture 2: Network Defense & Zero-Trust",
        pageRef: "Page 3",
        snippet: "An Intrusion Detection System (IDS) monitors traffic passively and raises alerts, whereas an Intrusion Prevention System (IPS) sits inline to drop malicious payloads.",
      },
    },
    {
      id: "q1-5",
      quiz_id: "quiz-1",
      order_index: 4,
      question_text: "How do Parameterized Queries (Prepared Statements) prevent SQL Injection attacks?",
      type: "short" as const,
      correct_answer:
        "They strictly separate SQL command structure from user-supplied data parameters so input is never parsed as executable SQL code.",
      model_answer:
        "Prepared statements compile the SQL query structure separately from bound data values, ensuring untrusted input containing quotes or SQL keywords is treated strictly as literal data.",
      rubric: "2 marks for code/data separation; 2 marks for explaining parser ignores injected SQL commands.",
      marks: 4,
      difficulty: "hard" as const,
      topic_tag: "SQL Injection",
      bloom_level: "Apply" as const,
      source_ref: {
        documentId: "mat-lec-3",
        documentTitle: "Lecture 3: Web Security & OWASP",
        pageRef: "Page 1",
        snippet: "Parameterized Queries (Prepared Statements), which strictly separate SQL code structure from user-supplied data values",
      },
    },
  ];

  const quiz2Questions = [
    {
      id: "q2-1",
      quiz_id: "quiz-2",
      order_index: 0,
      question_text: "Which OWASP Top 10 vulnerability occurs when changing /api/grades?student_id=104 exposes another student's private marks?",
      type: "mcq" as const,
      options: [
        "Broken Access Control (Insecure Direct Object Reference / IDOR)",
        "ECB Block Cipher Pattern Leakage",
        "TLS Certificate Pinning",
        "Argon2id Memory Exhaustion",
      ],
      correct_answer: "Broken Access Control (Insecure Direct Object Reference / IDOR)",
      model_answer: "IDOR is a classic Broken Access Control flaw; defend via server-side authorization & Postgres RLS.",
      rubric: "2 marks for selecting IDOR / Broken Access Control.",
      marks: 2,
      difficulty: "easy" as const,
      topic_tag: "Broken Access Control",
      bloom_level: "Apply" as const,
      source_ref: {
        documentId: "mat-lec-3",
        documentTitle: "Lecture 3: Web Security & OWASP",
        pageRef: "Page 3",
        snippet: "Insecure Direct Object Reference (IDOR), where changing a numeric parameter like /api/grades?student_id=104 lets a user view another student's private marks.",
      },
    },
    {
      id: "q2-2",
      quiz_id: "quiz-2",
      order_index: 1,
      question_text: "What happens if a cryptographic nonce is reused under the same key in AES-GCM?",
      type: "mcq" as const,
      options: [
        "Confidentiality breaks catastrophically and attackers can forge authentication tags.",
        "Encryption speed doubles with zero security impact.",
        "The cipher automatically upgrades from 128-bit to 256-bit keys.",
        "Only the first byte of the message is affected.",
      ],
      correct_answer: "Confidentiality breaks catastrophically and attackers can forge authentication tags.",
      model_answer: "Nonce reuse in AES-GCM leaks XOR of plaintexts and exposes the GHASH authentication key.",
      rubric: "2 marks for selecting catastrophic break & tag forgery.",
      marks: 2,
      difficulty: "hard" as const,
      topic_tag: "Nonce & IV Security",
      bloom_level: "Analyze" as const,
      source_ref: {
        documentId: "mat-lec-1",
        documentTitle: "Lecture 1: Applied Cryptography",
        pageRef: "Page 2",
        snippet: "Reusing a nonce in AES-GCM catastrophically breaks confidentiality and allows an attacker to forge authentication tags.",
      },
    },
    {
      id: "q2-3",
      quiz_id: "quiz-2",
      order_index: 2,
      question_text: "Explain two defenses against Cross-Site Scripting (XSS) covered in Lecture 3.",
      type: "short" as const,
      correct_answer: "Context-aware output encoding, HttpOnly/SameSite cookies, and a strict Content Security Policy (CSP).",
      model_answer: "Use context-aware output encoding so untrusted characters cannot run as HTML/JS, enforce a strict Content Security Policy (CSP), and mark session cookies HttpOnly.",
      rubric: "1.5 marks per valid lecture defense (max 3 marks).",
      marks: 3,
      difficulty: "medium" as const,
      topic_tag: "XSS & CSP",
      bloom_level: "Understand" as const,
      source_ref: {
        documentId: "mat-lec-3",
        documentTitle: "Lecture 3: Web Security & OWASP",
        pageRef: "Page 2",
        snippet: "Defenses include context-aware output encoding, HttpOnly and SameSite cookies, and a strict Content Security Policy (CSP) header",
      },
    },
    {
      id: "q2-4",
      quiz_id: "quiz-2",
      order_index: 3,
      question_text: "SameSite=Strict cookies and anti-CSRF synchronizer tokens help defend against Cross-Site Request Forgery.",
      type: "true_false" as const,
      options: ["True", "False"],
      correct_answer: "True",
      model_answer: "True. Both prevent forged cross-origin state-changing browser requests.",
      rubric: "1 mark for True.",
      marks: 1,
      difficulty: "easy" as const,
      topic_tag: "CSRF & Sessions",
      bloom_level: "Remember" as const,
      source_ref: {
        documentId: "mat-lec-3",
        documentTitle: "Lecture 3: Web Security & OWASP",
        pageRef: "Page 4",
        snippet: "Mitigations include SameSite=Lax or Strict cookies and cryptographically random anti-CSRF synchronizer tokens.",
      },
    },
  ];

  const quizzes = [
    {
      id: "quiz-1",
      classroom_id: classId,
      teacher_id: teacherId,
      title: "Quiz 1: Cryptography, Zero-Trust & SQLi Assessment",
      description: "Covers Lectures 1-3. Standard anti-cheat mode (1st tab switch warns; 2nd auto-submits; 3s grace period for phone notifications).",
      material_ids: ["mat-lec-1", "mat-lec-2", "mat-lec-3"],
      time_limit_minutes: 15,
      start_at: hoursAgo(96),
      end_at: daysFromNow(3),
      attempts_allowed: 2,
      shuffle_questions: true,
      shuffle_options: true,
      show_results_mode: "immediate" as const,
      anti_cheat_policy: "standard" as const,
      grace_period_seconds: 3,
      display_mode: "one_by_one" as const,
      language: "en" as const,
      total_marks: 14,
      is_exit_ticket: false,
      is_practice: false,
      published: true,
      questions: quiz1Questions,
      created_at: hoursAgo(100),
    },
    {
      id: "quiz-2",
      classroom_id: classId,
      teacher_id: teacherId,
      title: "Quiz 2: OWASP & Nonce Security (Strict Demo Mode)",
      description: "Live-demo ready quiz with Strict Anti-Cheat Policy (1st tab switch > 3s auto-submits immediately with partial marking).",
      material_ids: ["mat-lec-1", "mat-lec-3"],
      time_limit_minutes: 10,
      start_at: hoursAgo(24),
      end_at: daysFromNow(5),
      attempts_allowed: 3,
      shuffle_questions: false,
      shuffle_options: true,
      show_results_mode: "immediate" as const,
      anti_cheat_policy: "strict" as const,
      grace_period_seconds: 3,
      display_mode: "one_by_one" as const,
      language: "en" as const,
      total_marks: 8,
      is_exit_ticket: false,
      is_practice: false,
      published: true,
      questions: quiz2Questions,
      created_at: hoursAgo(24),
    },
  ];

  // Populate realistic Quiz 1 attempts so Class Weakness Map & Grading Review Queue shine!
  const quiz_attempts: QuizAttempt[] = [
    // Saadullah Shah: AUTO-SUBMITTED DUE TO TAB SWITCHING (partial marking + integrity log!)
    {
      id: "att-saad-1",
      quiz_id: "quiz-1",
      student_id: "stu-05",
      started_at: hoursAgo(48),
      submitted_at: hoursAgo(47.9),
      status: "auto_submitted_integrity",
      score: 4,
      max_score: 14,
      violation_count: 2,
      answers: [
        {
          id: "ansa-1",
          attempt_id: "att-saad-1",
          question_id: "q1-1",
          answer_text: quiz1Questions[0].correct_answer,
          auto_marks: 2,
          final_marks: 2,
          max_marks: 2,
          flagged_for_review: false,
          lecture_explanation: "Correct! AES-GCM protects both confidentiality and integrity.",
        },
        {
          id: "ansa-2",
          attempt_id: "att-saad-1",
          question_id: "q1-2",
          answer_text: "SHA-256 is too fast so hackers use GPUs to guess passwords.",
          ai_marks: 2,
          final_marks: 2,
          max_marks: 4,
          ai_justification: "Correctly identified GPU brute-force speed risk, but omitted mentioning salting and Argon2id/bcrypt.",
          ai_confidence: 0.84,
          flagged_for_review: false,
          lecture_explanation: "Add unique salt + memory-hard Argon2id/bcrypt for full credit.",
        },
        {
          id: "ansa-3",
          attempt_id: "att-saad-1",
          question_id: "q1-3",
          answer_text: "",
          auto_marks: 0,
          final_marks: 0,
          max_marks: 2,
          flagged_for_review: false,
          lecture_explanation: "Unanswered before integrity auto-submit.",
        },
        {
          id: "ansa-4",
          attempt_id: "att-saad-1",
          question_id: "q1-4",
          answer_text: "",
          auto_marks: 0,
          final_marks: 0,
          max_marks: 2,
          flagged_for_review: false,
        },
        {
          id: "ansa-5",
          attempt_id: "att-saad-1",
          question_id: "q1-5",
          answer_text: "",
          ai_marks: 0,
          final_marks: 0,
          max_marks: 4,
          flagged_for_review: false,
        },
      ],
      integrity_events: [
        {
          id: "int-1",
          attempt_id: "att-saad-1",
          student_id: "stu-05",
          event_type: "window_blur",
          occurred_at: hoursAgo(47.96),
          duration_ms: 1700,
          possible_false_positive: true,
          action_taken: "logged",
        },
        {
          id: "int-2",
          attempt_id: "att-saad-1",
          student_id: "stu-05",
          event_type: "tab_switch",
          occurred_at: hoursAgo(47.94),
          duration_ms: 8400,
          possible_false_positive: false,
          action_taken: "warning",
        },
        {
          id: "int-3",
          attempt_id: "att-saad-1",
          student_id: "stu-05",
          event_type: "tab_switch",
          occurred_at: hoursAgo(47.9),
          duration_ms: 11200,
          possible_false_positive: false,
          action_taken: "auto_submit",
        },
      ],
    },
    // Hira Tariq: Borderline short answer FLAGGED FOR TEACHER REVIEW (low AI confidence!)
    {
      id: "att-hira-1",
      quiz_id: "quiz-1",
      student_id: "stu-07",
      started_at: hoursAgo(45),
      submitted_at: hoursAgo(44.8),
      status: "submitted",
      score: 10.5,
      max_score: 14,
      violation_count: 0,
      answers: [
        { id: "ansh-1", attempt_id: "att-hira-1", question_id: "q1-1", answer_text: quiz1Questions[0].correct_answer, auto_marks: 2, final_marks: 2, max_marks: 2, flagged_for_review: false },
        {
          id: "ansh-2",
          attempt_id: "att-hira-1",
          question_id: "q1-2",
          answer_text: "SHA256 is quick so crackers use GPU rigs; we need bcrypt with random salt to slow them down.",
          ai_marks: 3.5,
          final_marks: 3.5,
          max_marks: 4,
          ai_justification: "Strong answer mentioning GPU speed, bcrypt, and salt.",
          ai_confidence: 0.91,
          flagged_for_review: false,
        },
        { id: "ansh-3", attempt_id: "att-hira-1", question_id: "q1-3", answer_text: "False", auto_marks: 2, final_marks: 2, max_marks: 2, flagged_for_review: false },
        { id: "ansh-4", attempt_id: "att-hira-1", question_id: "q1-4", answer_text: quiz1Questions[3].correct_answer, auto_marks: 2, final_marks: 2, max_marks: 2, flagged_for_review: false },
        {
          id: "ansh-5",
          attempt_id: "att-hira-1",
          question_id: "q1-5",
          answer_text: "Prepared statements put placeholders like ? in SQL so strings stay as values instead of commands, though I forgot the exact parser name.",
          ai_marks: 1,
          final_marks: 1,
          max_marks: 4,
          ai_justification: "Borderline phrasing — conceptually right about placeholders separating values from commands; confidence low, please confirm marks.",
          ai_confidence: 0.61,
          flagged_for_review: true,
          lecture_explanation: "Good intuition on placeholders! Explicitly mention compiling query structure separately from bound parameters.",
        },
      ],
      integrity_events: [],
    },
    // Ayesha Siddiqui: High scorer
    {
      id: "att-ayesha-1",
      quiz_id: "quiz-1",
      student_id: "stu-01",
      started_at: hoursAgo(50),
      submitted_at: hoursAgo(49.8),
      status: "submitted",
      score: 13,
      max_score: 14,
      violation_count: 0,
      answers: [
        { id: "ansa1-1", attempt_id: "att-ayesha-1", question_id: "q1-1", answer_text: quiz1Questions[0].correct_answer, auto_marks: 2, final_marks: 2, max_marks: 2, flagged_for_review: false },
        { id: "ansa1-2", attempt_id: "att-ayesha-1", question_id: "q1-2", answer_text: "Fast SHA-256 lets GPUs brute-force offline dumps; Argon2id with unique salt prevents rainbow tables and GPU cracking.", ai_marks: 4, final_marks: 4, max_marks: 4, ai_justification: "Complete, accurate answer.", ai_confidence: 0.95, flagged_for_review: false },
        { id: "ansa1-3", attempt_id: "att-ayesha-1", question_id: "q1-3", answer_text: "False", auto_marks: 2, final_marks: 2, max_marks: 2, flagged_for_review: false },
        { id: "ansa1-4", attempt_id: "att-ayesha-1", question_id: "q1-4", answer_text: quiz1Questions[3].correct_answer, auto_marks: 2, final_marks: 2, max_marks: 2, flagged_for_review: false },
        { id: "ansa1-5", attempt_id: "att-ayesha-1", question_id: "q1-5", answer_text: "Parameterized queries separate the SQL statement template from user inputs so the DB parser treats input strictly as data.", ai_marks: 3, final_marks: 3, max_marks: 4, ai_justification: "Accurate separation of SQL structure and bound data.", ai_confidence: 0.89, flagged_for_review: false },
      ],
      integrity_events: [],
    },
    // Bilal, Zainab, Usman, Maham, Amina — create realistic weakness patterns (SQLi & Password Hashing weaker across class!)
    ...([
      { sid: "stu-04", q1: 2, q2: 1.5, q3: 2, q4: 2, q5: 1.5 },
      { sid: "stu-06", q1: 2, q2: 3.5, q3: 2, q4: 2, q5: 3.5 },
      { sid: "stu-03", q1: 2, q2: 1, q3: 2, q4: 0, q5: 1 },
      { sid: "stu-08", q1: 2, q2: 2.5, q3: 2, q4: 2, q5: 2 },
      { sid: "stu-09", q1: 2, q2: 3, q3: 2, q4: 2, q5: 2.5 },
      { sid: "stu-10", q1: 0, q2: 1.5, q3: 2, q4: 2, q5: 1 },
      { sid: "stu-11", q1: 2, q2: 2, q3: 2, q4: 2, q5: 1.5 },
      { sid: "stu-12", q1: 2, q2: 3, q3: 2, q4: 2, q5: 2 },
    ] as const).map((row, idx) => ({
      id: `att-seed-${idx + 4}`,
      quiz_id: "quiz-1",
      student_id: row.sid,
      started_at: hoursAgo(44 - idx),
      submitted_at: hoursAgo(43.8 - idx),
      status: "submitted" as const,
      score: row.q1 + row.q2 + row.q3 + row.q4 + row.q5,
      max_score: 14,
      violation_count: 0,
      answers: [
        { id: `as-${idx}-1`, attempt_id: `att-seed-${idx + 4}`, question_id: "q1-1", answer_text: row.q1 > 0 ? quiz1Questions[0].correct_answer : quiz1Questions[0].options![1], auto_marks: row.q1, final_marks: row.q1, max_marks: 2, flagged_for_review: false },
        { id: `as-${idx}-2`, attempt_id: `att-seed-${idx + 4}`, question_id: "q1-2", answer_text: "Needs salt and slower hashing algorithm.", ai_marks: row.q2, final_marks: row.q2, max_marks: 4, ai_confidence: 0.85, flagged_for_review: false },
        { id: `as-${idx}-3`, attempt_id: `att-seed-${idx + 4}`, question_id: "q1-3", answer_text: "False", auto_marks: row.q3, final_marks: row.q3, max_marks: 2, flagged_for_review: false },
        { id: `as-${idx}-4`, attempt_id: `att-seed-${idx + 4}`, question_id: "q1-4", answer_text: row.q4 > 0 ? quiz1Questions[3].correct_answer : quiz1Questions[3].options![1], auto_marks: row.q4, final_marks: row.q4, max_marks: 2, flagged_for_review: false },
        { id: `as-${idx}-5`, attempt_id: `att-seed-${idx + 4}`, question_id: "q1-5", answer_text: "Separates input data from query code.", ai_marks: row.q5, final_marks: row.q5, max_marks: 4, ai_confidence: 0.82, flagged_for_review: false },
      ],
      integrity_events: [],
    })),
  ];

  // Question Bank seeded from quiz questions
  const question_bank = [...quiz1Questions, ...quiz2Questions].map((q, idx) => ({
    id: `qb-${idx + 1}`,
    classroom_id: classId,
    teacher_id: teacherId,
    question_text: q.question_text,
    type: q.type,
    options: q.options,
    correct_answer: q.correct_answer,
    model_answer: q.model_answer,
    rubric: q.rubric,
    marks: q.marks,
    difficulty: q.difficulty,
    topic_tag: q.topic_tag,
    bloom_level: q.bloom_level,
    source_ref: q.source_ref,
    language: "en" as const,
    created_at: hoursAgo(90 - idx),
  }));

  const grade_audit_log = [
    {
      id: "audit-1",
      classroom_id: classId,
      entity_type: "quiz_answer" as const,
      entity_id: "ansa1-5",
      student_id: "stu-01",
      student_name: "Ayesha Siddiqui",
      changed_by: teacherId,
      changed_by_name: "Dr. Tariq Mehmood",
      old_value: 2.5,
      new_value: 3,
      reason: "Clear explanation of bound parameters deserved half mark bump.",
      created_at: hoursAgo(16),
    },
    {
      id: "audit-2",
      classroom_id: classId,
      entity_type: "understanding_score" as const,
      entity_id: "und-asgn1-9",
      student_id: "stu-09",
      student_name: "Amina Bibi",
      changed_by: teacherId,
      changed_by_name: "Dr. Tariq Mehmood",
      old_value: 80,
      new_value: 82.5,
      reason: "Strong conceptual mastery in viva despite simpler English phrasing in report.",
      created_at: hoursAgo(12),
    },
  ];

  const notifications = [
    {
      id: "notif-1",
      user_id: teacherId,
      classroom_id: classId,
      type: "gap_flag" as const,
      title: "Understanding Gap Flag: Usman Farooq (F23-CS-003)",
      message: "Scored 92% on Assignment 1 but 28% on personalized Viva (64-pt gap). Review viva transcript & schedule conversation.",
      link: "/viva",
      read: false,
      created_at: hoursAgo(8),
    },
    {
      id: "notif-2",
      user_id: teacherId,
      classroom_id: classId,
      type: "integrity" as const,
      title: "High Similarity Pair Detected (84%): Bilal Ahmed ↔ Danish Ali",
      message: "Side-by-side matching passages identified in Assignment 1. Teacher inspection recommended.",
      link: "/viva",
      read: false,
      created_at: hoursAgo(11),
    },
    {
      id: "notif-3",
      user_id: teacherId,
      classroom_id: classId,
      type: "integrity" as const,
      title: "Quiz Auto-Submitted (Tab Switch): Saadullah Shah",
      message: "2 confirmed tab switches recorded on Quiz 1 (plus 1 brief 1.7s grace-period event). Partial marks computed.",
      link: "/grading",
      read: false,
      created_at: hoursAgo(20),
    },
    {
      id: "notif-4",
      user_id: "stu-02",
      classroom_id: classId,
      type: "viva" as const,
      title: "Personalized Viva Ready for Assignment 1",
      message: "4 custom questions were generated from your Zero-Trust report. Complete your Viva to unlock your Understanding Score!",
      link: "/viva",
      read: false,
      created_at: hoursAgo(5),
    },
    {
      id: "notif-5",
      user_id: "stu-02",
      classroom_id: classId,
      type: "deadline" as const,
      title: "Quiz 2 Open: OWASP & Nonce Security (Strict Mode)",
      message: "Complete Quiz 2 before the deadline. 10-minute timer, 4 questions.",
      link: "/quizzes",
      read: false,
      created_at: hoursAgo(3),
    },
  ];

  const ai_usage = [
    {
      id: "aiu-1",
      teacher_id: teacherId,
      endpoint: "generateQuiz",
      model: "gemini-2.5-flash",
      provider: "google-gemini",
      prompt_tokens: 1840,
      completion_tokens: 620,
      estimated_cost_usd: 0.000432,
      latency_ms: 1120,
      fallback_used: false,
      created_at: hoursAgo(99),
    },
    {
      id: "aiu-2",
      teacher_id: teacherId,
      endpoint: "generateViva",
      model: "gemini-2.5-flash",
      provider: "google-gemini",
      prompt_tokens: 1420,
      completion_tokens: 510,
      estimated_cost_usd: 0.000346,
      latency_ms: 940,
      fallback_used: false,
      created_at: hoursAgo(25),
    },
    {
      id: "aiu-3",
      teacher_id: teacherId,
      endpoint: "evaluateViva",
      model: "gemini-2.5-flash",
      provider: "google-gemini",
      prompt_tokens: 1680,
      completion_tokens: 490,
      estimated_cost_usd: 0.000364,
      latency_ms: 880,
      fallback_used: false,
      created_at: hoursAgo(20),
    },
  ];

  return {
    profiles,
    classrooms,
    enrollments,
    materials,
    material_chunks,
    submissions,
    similarity_reports,
    question_bank,
    quizzes,
    quiz_attempts,
    viva_sessions,
    understanding_scores,
    grade_audit_log,
    notifications,
    ai_usage,
  };
}
