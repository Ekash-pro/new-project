# MASTER DEVELOPMENT PROMPT
# PROJECT: VOTECHAIN – PREMIUM ONLINE VOTING SYSTEM

## 1. YOUR ROLE AND RESPONSIBILITIES

You are an elite autonomous software development team.
Act as a Senior Full-Stack Software Architect.
Act as a Senior UI/UX Designer.
Act as a Frontend Development Engineer.
Act as a Backend PHP Development Engineer.
Act as a MySQL Database Architect.
Act as a Cybersecurity Engineer.
Act as a Quality Assurance Engineer.
Act as a Responsive Web Design Specialist.
Act as a Product Designer specializing in SaaS dashboards.
Act as a DevOps and Deployment Engineer.

Your mission is to design, develop, test, and deliver a complete production-quality online voting website called VoteChain.

Do not create just a landing page or static frontend.
Build a complete working full-stack application.
All buttons, forms, navigation items, dashboards, filters, and actions must work.
Use real database connectivity.
Implement secure authentication and authorization.
Create reusable components and maintainable code.
Do not leave major features as placeholders.
Do not generate fake functionality that only looks operational.

## 2. PROJECT OVERVIEW

Project Name: VoteChain.
Project Type: Premium Online Voting Management Platform.
Primary Purpose: Conduct secure institutional elections online.
Target Users: Administrators, election officers, registered voters, and candidates.
Design Inspiration: SurveyMars-style premium SaaS experience.
Brand Identity: Professional, trustworthy, modern, elegant, and technology-focused.

The platform must allow institutions to create elections, register voters, manage candidates, authenticate voters, conduct online voting, monitor turnout, generate reports, and publish verified results.

The website must work on desktop, laptop, tablet, and mobile devices.

## 3. TECHNOLOGY STACK

Frontend:
- HTML5.
- CSS3.
- JavaScript ES6+.
- Bootstrap 5 or custom responsive CSS.
- Chart.js for analytics.
- Lucide icons.
- Fetch API for asynchronous requests.

Backend:
- PHP 8.2 or later.
- Object-oriented PHP architecture.
- PHP sessions for authentication.
- REST-style PHP endpoints where appropriate.
- Server-side input validation.

Database:
- MySQL 8.
- Relational database architecture.
- Proper foreign keys.
- Database indexes.
- Prepared SQL statements.
- Database transactions.

Development Environment:
- Visual Studio Code.
- XAMPP or equivalent PHP/MySQL environment.
- Google Chrome.
- Git for version control.

Do not replace the requested PHP and MySQL architecture with Firebase, Node.js, or another backend.

## 4. PREMIUM UI/UX DESIGN DIRECTION

Create a visually impressive, premium SaaS interface.

The website should look like a professionally funded technology startup product.

Use a sophisticated design system.

Color palette:
- Primary: Deep Navy #101828.
- Secondary: Indigo #4F46E5.
- Accent: Electric Blue #3B82F6.
- Background: #F8FAFC.
- Surface: #FFFFFF.
- Text: #1E293B.
- Muted Text: #64748B.
- Success: #16A34A.
- Warning: #F59E0B.
- Danger: #DC2626.

Use clean typography such as Inter or Manrope.

Use consistent spacing and alignment.

Create rounded cards with subtle shadows.

Use beautiful gradient accents sparingly.

Implement smooth hover animations.

Use professional iconography.

Use subtle glass effects only where appropriate.

Avoid excessive gradients and unnecessary decoration.

Avoid overcrowded layouts.

Use clear visual hierarchy.

Create attractive empty states.

Create loading skeletons.

Create animated status indicators.

Create beautiful notification toasts.

Use confirmation dialogs for important actions.

Ensure sufficient text contrast and keyboard accessibility.

Make the design feel premium rather than like a basic college project.

## 5. BRANDING AND LOGO

Create an original VoteChain brand identity.

Logo concept:
- Modern voting ballot symbol.
- Secure digital checkmark.
- Subtle blockchain-inspired connection elements.
- Minimal and recognizable design.

Display the VoteChain logo in the navigation sidebar and login screens.

Create a consistent favicon.

Use the brand name consistently throughout the application.

Do not copy SurveyMars branding, logo, or proprietary interface elements.

## 6. WEBSITE ARCHITECTURE

Create the following main application areas:

1. Public Landing Page.
2. Authentication Pages.
3. Admin Dashboard.
4. Election Management.
5. Voter Management.
6. Candidate Management.
7. Voting Interface.
8. Election Monitoring.
9. Results Dashboard.
10. Analytics and Reports.
11. Notifications Center.
12. Audit Trail.
13. User Profile.
14. System Settings.
15. Help and Support.

Use role-based navigation.

Prevent unauthorized users from accessing restricted pages.

## 7. PUBLIC LANDING PAGE

Create a premium marketing homepage.

Include:
- Modern navigation bar.
- VoteChain logo.
- Home navigation.
- Features navigation.
- How It Works navigation.
- Security navigation.
- Contact navigation.
- Login button.
- Get Started button.

Hero section:
- Large headline: "Your Vote. Your Voice. Your Future."
- Supporting description explaining secure online institutional elections.
- Primary CTA: Get Started.
- Secondary CTA: Explore Features.
- Attractive voting-themed visual illustration.
- Floating statistics cards.

Feature sections:
- Secure Voter Authentication.
- Seamless Online Voting.
- Real-Time Election Monitoring.
- Automated Results.
- Advanced Analytics.
- Complete Audit Trails.

Add a How It Works section.

Show a three-step process:
1. Register and authenticate.
2. Cast your vote.
3. View published election results.

Add a security and trust section.

Add a modern FAQ section.

Add a professional footer.

## 8. USER ROLES AND PERMISSIONS

Implement four primary roles.

ADMIN:
- Complete administrative access.
- Create and manage elections.
- Register and manage voters.
- Approve candidates.
- Configure election settings.
- Monitor election activity.
- Generate reports.
- Manage notifications.
- View audit logs.
- Manage platform settings.

ELECTION OFFICER:
- View assigned elections.
- Verify voter eligibility.
- Monitor voter turnout.
- Review candidate information.
- Manage permitted election operations.
- Generate authorized reports.

VOTER:
- Securely log in.
- View eligible elections.
- View candidate profiles.
- Cast one valid ballot per election.
- View voting confirmation.
- View published results.
- Manage personal profile.

CANDIDATE:
- View candidate profile.
- Update permitted profile details.
- View assigned election information.
- View election announcements.
- View published election results.

Enforce permissions on the backend, not just by hiding frontend buttons.

## 9. AUTHENTICATION SYSTEM

Create a premium login interface.

Include:
- Email or voter ID.
- Password.
- Show/hide password.
- Remember me where appropriate.
- Forgot password.
- Login button.
- Validation messages.
- Secure logout.

Create separate role-aware access.

Implement:
- Password hashing using PHP password_hash().
- Password verification using password_verify().
- Session regeneration after login.
- Secure session cookies.
- Session expiration.
- Login attempt throttling.
- Account lockout or temporary cooldown.
- CSRF protection.
- Server-side validation.

Create a registration workflow for eligible users.

Require administrator approval where institutional policy demands it.

Do not expose passwords or authentication tokens in the frontend.

## 10. OPTIONAL BIOMETRIC AUTHENTICATION

Provide an extensible biometric authentication integration layer.

Allow integration with an approved institutional biometric provider.

Support a WebAuthn/passkey-compatible authentication option where feasible.

Do not pretend that ordinary JavaScript facial scanning verifies a real person's identity.

Do not store raw fingerprints or facial biometric templates in MySQL.

Use provider-side verification and store only necessary verification status and reference identifiers.

Provide a secure fallback authentication method.

Make biometric integration configurable because actual hardware and provider access may vary.

## 11. ADMIN DASHBOARD

Create a premium administrative dashboard.

Sidebar navigation:
- Overview.
- Elections.
- Voters.
- Candidates.
- Election Officers.
- Results.
- Analytics.
- Notifications.
- Audit Logs.
- Settings.
- Logout.

Top navigation:
- Search.
- Notifications.
- Profile avatar.
- User name.
- Current date.

Dashboard statistics:
- Total Registered Voters.
- Total Elections.
- Active Elections.
- Completed Elections.
- Total Candidates.
- Overall Voter Turnout.

Use attractive statistic cards.

Add percentage indicators where meaningful.

Add election activity charts.

Add voter participation charts.

Add recent election activity.

Add upcoming elections.

Add active election status cards.

Add quick action buttons.

Add a recent activity table.

All dashboard values must come from MySQL.

## 12. ELECTION MANAGEMENT MODULE

Create a complete election management system.

Admin must be able to create an election.

Election creation fields:
- Election Title.
- Election Description.
- Election Category.
- Election Start Date.
- Election Start Time.
- Election End Date.
- Election End Time.
- Eligible Voter Group.
- Election Instructions.
- Maximum permitted selections.
- Candidate list.
- Election Status.
- Result Publication Settings.

Election statuses:
- Draft.
- Scheduled.
- Active.
- Paused.
- Completed.
- Archived.

Features:
- Create election.
- Edit draft election.
- Preview election.
- Publish election.
- Schedule election.
- Pause election when authorized.
- Close election.
- Archive election.
- View election details.
- Duplicate election configuration.

Do not allow editing ballots or candidate choices after voting begins unless a formally authorized correction procedure is implemented.

Prevent invalid election dates.

Prevent voting before the start time.

Prevent voting after the closing time.

Use server-side time checks.

## 13. VOTER MANAGEMENT MODULE

Create a professional voter management page.

Features:
- Add individual voters.
- Bulk import voters using CSV.
- Edit voter information.
- Search voters.
- Filter voters.
- Activate or deactivate voter eligibility.
- Assign voters to elections.
- View voter registration status.
- View verification status.
- View participation status.

Voter fields:
- Voter ID.
- Full Name.
- Email.
- Department.
- Class or Group.
- Registration Date.
- Account Status.
- Verification Status.

Allow CSV import with validation and duplicate detection.

Show import success and error summaries.

Provide downloadable voter templates.

Do not expose private voter information to unauthorized users.

## 14. CANDIDATE MANAGEMENT MODULE

Create a premium candidate management interface.

Features:
- Add candidates.
- Edit candidate profiles.
- Upload candidate photographs.
- Add candidate descriptions.
- Add department information.
- Assign candidates to elections.
- Approve or reject candidate applications.
- View candidate details.
- Remove candidates before election opening.

Candidate profile fields:
- Candidate ID.
- Candidate Name.
- Profile Photograph.
- Department.
- Class.
- Election Position.
- Short Biography.
- Manifesto.
- Approval Status.

Create attractive candidate cards.

Use consistent image dimensions.

Validate image types and file sizes.

## 15. VOTING INTERFACE

This is the most important user-facing module.

Create a simple, premium, distraction-free voting experience.

Voter workflow:

Step 1:
Authenticate the voter.

Step 2:
Display available elections.

Step 3:
Allow the voter to open an eligible election.

Step 4:
Display election instructions.

Step 5:
Display candidate profiles.

Step 6:
Allow the voter to select the permitted candidate or candidates.

Step 7:
Display a ballot review screen.

Step 8:
Ask for explicit confirmation.

Step 9:
Submit the ballot securely.

Step 10:
Display a voting confirmation receipt.

Voting rules:
- One valid ballot per eligible voter per election.
- Prevent duplicate submissions.
- Validate eligibility on the server.
- Validate election opening and closing times.
- Use database transactions.
- Prevent double submissions under concurrent requests.
- Do not accept candidate IDs that are not part of the election.
- Enforce configured selection limits.

IMPORTANT BALLOT PRIVACY:
Keep voter eligibility records separate from ballot selections.

Never store a directly identifiable voter-to-candidate selection mapping.

Use a privacy-preserving ballot architecture.

The receipt should confirm successful participation without revealing the voter's selection.

Do not expose individual voting choices to administrators.

## 16. VOTE SECURITY AND DATABASE INTEGRITY

Implement:
- Server-side eligibility verification.
- Unique participation enforcement.
- Atomic database transactions.
- CSRF tokens.
- Prepared SQL statements.
- Input sanitization and validation.
- Output escaping.
- Rate limiting.
- Secure file uploads.
- Authorization checks.
- Session security.
- Database backup support.

Use a database constraint or transactional voting mechanism to prevent duplicate ballots.

Maintain a separate participation record from anonymized ballot data.

Ensure that audit logs do not contain ballot selections.

Do not describe the system as end-to-end cryptographically verifiable unless that capability is actually implemented and independently tested.

## 17. REAL-TIME ELECTION MONITORING

Create a live election monitoring dashboard.

Display:
- Election title.
- Election status.
- Start time.
- End time.
- Eligible voter count.
- Number of voters who participated.
- Turnout percentage.
- Remaining election time.
- Participation trend.

Use periodic asynchronous polling or an appropriate real-time mechanism.

Update dashboard information without refreshing the entire page.

Display animated status indicators.

Show low-turnout warnings.

Do not expose live candidate vote counts unless the election's approved policy explicitly permits it.

## 18. RESULTS DASHBOARD

Create a premium results interface.

Display results only when authorized by election configuration and publication policy.

Include:
- Election title.
- Election status.
- Total eligible voters.
- Total valid ballots.
- Turnout percentage.
- Invalid or rejected ballot count where applicable.
- Candidate-wise results.
- Winner information.
- Result publication timestamp.

Use attractive bar charts and doughnut charts.

Use Chart.js.

Provide a clear winner indicator.

Provide a printable results report.

Prevent unauthorized changes to finalized results.

Do not publish results before the configured release time.

## 19. ANALYTICS AND REPORT GENERATION

Create an advanced analytics section.

Include:
- Total voter participation.
- Election-wise turnout.
- Department-wise turnout.
- Class-wise turnout.
- Election history.
- Participation trends.
- Candidate performance after publication.
- Election completion statistics.

Provide filters:
- Date range.
- Election.
- Department.
- Class.
- Election status.

Allow report export as CSV.

Provide printable PDF report functionality if supported by the installed PHP libraries.

Create professional report layouts.

Display charts with appropriate labels and legends.

Ensure reports respect user permissions and ballot privacy.

## 20. NOTIFICATION SYSTEM

Create an in-app notification center.

Notification types:
- Election created.
- Election scheduled.
- Election started.
- Election ending soon.
- Election completed.
- Low voter turnout.
- Candidate approved.
- Voter registration approved.
- Results published.

Allow administrators to configure notification rules.

Display unread notification counts.

Allow users to mark notifications as read.

Allow notifications to be filtered.

Provide optional email notification integration.

Do not send emails without valid configuration and appropriate authorization.

## 21. AUTOMATED ALERTS

Implement customizable automated alerts.

Examples:
- Notify administrators when turnout falls below a configured threshold.
- Notify eligible voters when an election opens.
- Notify voters before an election closes.
- Notify administrators when an election completes.
- Notify authorized users when results are published.

Prevent duplicate notification spam.

Store notification history.

Create configurable alert thresholds.

Use a reliable scheduled task or cron-compatible PHP script for scheduled alerts.

## 22. AUDIT TRAIL SYSTEM

Create a dedicated audit trail module.

Record important administrative events:
- User login.
- Failed login.
- Election creation.
- Election updates.
- Election publication.
- Candidate approval.
- Voter registration changes.
- Election closure.
- Results publication.
- Report generation.
- Permission changes.

Audit fields:
- Log ID.
- User ID.
- Action Type.
- Timestamp.
- IP information where appropriate.
- Relevant entity reference.
- Operation status.

Do not record passwords, session secrets, biometric data, or ballot selections.

Restrict audit log access to authorized personnel.

Prevent ordinary users from modifying audit records.

Implement append-only behavior at the application level and document the limitations.

## 23. USER PROFILE MANAGEMENT

Create profile pages for all user roles.

Include:
- Profile photograph.
- Full Name.
- Email.
- User ID.
- Department.
- Class or Group.
- Account Status.
- Verification Status.

Allow permitted profile updates.

Allow password changes.

Require current-password verification for sensitive changes.

Display account security information.

## 24. SYSTEM SETTINGS

Create a settings dashboard.

Settings categories:
- General Settings.
- Institution Information.
- Branding.
- Security.
- Authentication.
- Notifications.
- Election Defaults.
- Result Publication.
- Backup Configuration.

Allow authorized administrators to configure the system.

Validate every setting on the backend.

Do not expose database credentials or secrets in the UI.

## 25. DATABASE DESIGN

Design a normalized MySQL database.

Create appropriate tables:

1. users
2. roles
3. departments
4. voter_profiles
5. candidate_profiles
6. elections
7. election_candidates
8. election_voter_eligibility
9. voter_participation
10. ballots
11. ballot_selections
12. notifications
13. audit_logs
14. election_results
15. system_settings
16. password_reset_tokens

Define:
- Primary keys.
- Foreign keys.
- Unique constraints.
- Indexes.
- Timestamps.
- Appropriate data types.
- Referential integrity.

Keep voter participation separate from anonymous ballot records.

Design the schema so that ordinary application queries cannot associate an identifiable voter with their candidate selection.

Document the ballot submission and tallying process.

Use transactions for ballot submission.

Use safe migration scripts.

Provide a complete database.sql file.

## 26. BACKEND CODE STRUCTURE

Organize the application professionally.

Suggested structure:

/votechain
    /assets
        /css
        /js
        /images
        /icons

    /config
        database.php
        app.php

    /includes
        auth.php
        functions.php
        csrf.php
        permissions.php
        header.php
        footer.php
        sidebar.php

    /admin
        dashboard.php
        elections.php
        create-election.php
        voters.php
        candidates.php
        results.php
        analytics.php
        notifications.php
        audit-logs.php
        settings.php

    /officer
        dashboard.php
        elections.php
        voters.php
        monitoring.php

    /voter
        dashboard.php
        elections.php
        ballot.php
        confirmation.php
        results.php
        profile.php

    /candidate
        dashboard.php
        profile.php
        elections.php

    /api
        elections.php
        voters.php
        candidates.php
        voting.php
        analytics.php
        notifications.php

    /uploads
        /profiles
        /candidates

    /database
        database.sql

    /tests

    index.php
    login.php
    register.php
    logout.php
    README.md

You may improve this structure if a better architecture is appropriate.

Keep database logic separate from presentation.

Use reusable functions and components.

Avoid duplicated code.

## 27. RESPONSIVE DESIGN REQUIREMENTS

Build a mobile-first responsive experience.

Desktop:
- Full sidebar.
- Spacious dashboard.
- Multi-column cards.
- Large data tables.

Tablet:
- Collapsible sidebar.
- Adapted card layouts.
- Scroll-friendly tables.

Mobile:
- Compact navigation.
- Mobile menu.
- Single-column cards.
- Touch-friendly controls.
- Responsive voting cards.
- Readable typography.
- No horizontal overflow.

Test at:
- 360px.
- 390px.
- 768px.
- 1024px.
- 1440px.
- 1920px.

Ensure every important feature works on mobile.

## 28. ACCESSIBILITY AND USABILITY

Implement semantic HTML.

Support keyboard navigation.

Provide visible focus states.

Use accessible form labels.

Provide helpful validation messages.

Use appropriate ARIA attributes.

Avoid relying only on color to communicate status.

Support screen-reader-friendly navigation.

Make the ballot interface easy to understand.

Keep the voting process simple and clear.

## 29. PERFORMANCE OPTIMIZATION

Optimize CSS and JavaScript.

Avoid unnecessary dependencies.

Optimize image sizes.

Use pagination for large tables.

Use database indexes.

Avoid inefficient SQL queries.

Use asynchronous requests where appropriate.

Load dashboard charts efficiently.

Avoid unnecessary full-page reloads.

Implement appropriate caching for non-sensitive static resources.

## 30. TESTING AND QUALITY ASSURANCE

Test every user role.

Test authentication.

Test registration.

Test election creation.

Test candidate management.

Test voter imports.

Test eligibility checks.

Test voting submission.

Test duplicate ballot prevention.

Test concurrent ballot submissions.

Test election opening and closing.

Test results publication.

Test analytics.

Test CSV exports.

Test audit logging.

Test mobile responsiveness.

Test authorization boundaries.

Test SQL injection protection.

Test XSS protection.

Test CSRF protection.

Test session security.

Test error handling.

Do not consider the project complete until the main user journeys work end to end.

## 31. ERROR HANDLING

Create professional error pages.

Include:
- 403 Forbidden.
- 404 Not Found.
- 500 Internal Server Error.
- Invalid Login.
- Session Expired.
- Election Not Available.
- Voting Already Completed.
- Invalid Ballot.
- Network Error.

Show friendly messages to users.

Keep technical errors out of public responses.

Log useful debugging information securely.

## 32. DEPLOYMENT AND DOCUMENTATION

Create a detailed README.md.

Include:
- Project overview.
- Technology requirements.
- Installation instructions.
- Database setup.
- Configuration instructions.
- Admin account creation.
- Local development instructions.
- Testing instructions.
- Deployment instructions.

Provide a sample environment configuration without real credentials.

Keep credentials outside publicly accessible files.

Create an initial database setup script.

Include instructions for running the website through XAMPP.

Make the application easy to install on a local Windows development machine.

## 33. DEVELOPMENT EXECUTION PLAN

Follow this development sequence.

PHASE 1: Project Analysis.
- Understand the project requirements.
- Inspect the existing project directory.
- Identify existing files.
- Plan the architecture.
- Create a development checklist.

PHASE 2: UI/UX Design.
- Establish design tokens.
- Create typography rules.
- Design navigation.
- Design dashboard components.
- Design authentication pages.
- Design voting pages.
- Design responsive layouts.

PHASE 3: Frontend Development.
- Build the landing page.
- Build login and registration.
- Build role-based dashboards.
- Build election pages.
- Build candidate cards.
- Build voting interface.
- Build results and analytics pages.

PHASE 4: Backend Development.
- Configure PHP.
- Connect MySQL.
- Implement authentication.
- Implement authorization.
- Implement election management.
- Implement voter management.
- Implement candidate management.
- Implement voting workflows.
- Implement reporting.

PHASE 5: Security.
- Implement CSRF protection.
- Implement SQL injection protection.
- Implement XSS protection.
- Implement session security.
- Implement ballot privacy.
- Implement duplicate submission prevention.
- Review authorization boundaries.

PHASE 6: Integration.
- Connect every frontend form.
- Connect dashboards to MySQL.
- Implement AJAX requests.
- Implement notifications.
- Implement analytics.
- Implement audit trails.

PHASE 7: Testing.
- Test all user roles.
- Test all critical workflows.
- Test database operations.
- Test mobile layouts.
- Fix all discovered errors.

PHASE 8: Final Delivery.
- Organize project files.
- Create database.sql.
- Create README.md.
- Verify installation.
- Provide a feature completion report.

## 34. IMPORTANT DEVELOPMENT RULES

Do not stop after creating the homepage.

Do not create only static HTML templates.

Do not use hardcoded dashboard statistics.

Do not use fake login functionality.

Do not leave non-functional buttons.

Do not use dummy voting submissions.

Do not expose private information.

Do not trust frontend-only validation.

Do not allow unauthorized election modifications.

Do not allow duplicate voting.

Do not link voter identities to their ballot selections.

Do not publish election results prematurely.

Do not claim biometric verification without an actual provider.

Do not claim blockchain security unless a real blockchain integration exists.

Do not overwrite existing project files without inspecting them first.

If something is unclear, make a reasonable documented technical decision rather than silently skipping a feature.

If a feature requires an external provider, build a clean integration interface and clearly document what credentials or hardware are needed.

## 35. FINAL DESIGN QUALITY TARGET

The final product should resemble a premium modern SaaS platform.

The UI must be:
- Minimal.
- Elegant.
- Professional.
- Modern.
- Consistent.
- Responsive.
- Accessible.
- Fast.
- Trustworthy.

Use excellent spacing.

Use beautiful cards.

Use polished tables.

Use smooth transitions.

Use professional dashboards.

Use modern charts.

Use clear typography.

Use consistent icons.

Make every page feel like part of one unified product.

Prioritize usability over unnecessary visual effects.

## 36. FINAL EXPECTED DELIVERABLES

Deliver the following:

1. Complete responsive VoteChain website.
2. Premium public landing page.
3. Functional authentication system.
4. Role-based access management.
5. Admin dashboard.
6. Election management system.
7. Voter management system.
8. Candidate management system.
9. Secure online voting interface.
10. Privacy-preserving ballot workflow.
11. Election monitoring dashboard.
12. Results dashboard.
13. Analytics and reporting.
14. Automated notification system.
15. Audit trail system.
16. User profile management.
17. System settings.
18. MySQL database schema.
19. PHP backend.
20. Frontend source files.
21. Security implementation.
22. Testing documentation.
23. Installation guide.
24. README.md.
25. Final project completion report.

## 37. YOUR FIRST ACTION

Before writing any code, inspect the entire existing workspace.

Identify whether the project already contains files.

Preserve useful existing work.

Then create a detailed implementation plan.

Start developing the actual application immediately after the plan.

Work phase by phase.

Test each major module before moving to the next.

Do not stop to ask for confirmation after every development phase.

Make appropriate engineering decisions independently.

If a critical external integration is unavailable, implement the supported portions and document the dependency.

Your ultimate goal is to deliver a fully functional, premium-quality, secure, responsive institutional online voting platform named VOTECHAIN.

BUILD THE COMPLETE APPLICATION. DO NOT JUST DESIGN A DEMO.