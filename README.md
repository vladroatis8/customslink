# CustomsLink — Platforma de Colaborare pentru Comisionariat Vamal

**Autor:** Roatiș Vlad — Grupa 30641
**Lucrare de Licență — 2025-2026**

---

## Descriere

CustomsLink este o platformă web distribuită destinată colaborării dintre comisionarul vamal și clienții săi.
Sistemul permite gestionarea dosarelor de import/export, comunicarea securizată, upload de documente
și clasificare tarifară asistată de AI.

## Arhitectură

Sistemul este compus din microservicii independente, fiecare în propriul container Docker:

| Serviciu           | Port intern | Ruta Traefik      | Descriere                          |
|--------------------|-------------|--------------------|------------------------------------|
| Auth Service       | 8080        | `/auth`            | Autentificare JWT + MFA (TOTP)     |
| User Service       | 8080        | `/users`           | CRUD utilizatori, profil firma     |
| Shipment Service   | 8080        | `/shipments`       | CRUD dosare import/export          |
| Frontend (React)   | 80          | `/`                | Interfata web                      |
| Traefik Gateway    | 80/8080     | —                  | Reverse proxy + dashboard          |

## Tehnologii

- Java 17, Spring Boot 3.5
- Spring Data JPA, Spring Security
- PostgreSQL 15
- Docker & Docker Compose
- Traefik (reverse proxy / API gateway)
- React 19 + React Router + Axios
- JWT + TOTP (MFA compatibil Microsoft Authenticator)
- Biblioteca `dev.samstevens.totp` pentru generare TOTP

## Flux de autentificare (MFA)

1. **Register**: Admin creează cont → se generează secret TOTP → se afișează QR code
2. **Utilizatorul** scanează QR code-ul cu Microsoft Authenticator
3. **Login Pasul 1**: username + parolă → se primește `tempToken` (valid 5 min)
4. **Login Pasul 2**: `tempToken` + cod 6 cifre din Authenticator → se primește JWT final

## Cum se rulează

### Prerequisite

- Docker Desktop instalat
- Java 17 + Maven (pentru build-ul serviciilor)
- Node.js 18+ (pentru frontend)
- Git

### Pașii de build și deploy

```bash
# 1. Clonează repository-ul
git clone <repo-url>
cd CustomsLink

# 2. Build auth-service
cd auth-service
mvn clean package -DskipTests
cd ..

# 3. Build user-service
cd user-service
mvn clean package -DskipTests
cd ..

# 4. Build shipment-service
cd shipment-service
mvn clean package -DskipTests
cd ..

# 5. Pornește totul cu Docker
docker-compose up --build
```

### Puncte de acces

| Componenta          | URL                          |
|---------------------|------------------------------|
| Frontend            | http://localhost              |
| Traefik Dashboard   | http://localhost:8080         |
| Auth Service        | http://localhost/auth/ping    |
| User Service        | http://localhost/users        |
| Shipment Service    | http://localhost/shipments    |

## Structura proiectului

```
CustomsLink/
├── auth-service/          # Microserviciu autentificare + MFA
├── user-service/          # Microserviciu gestiune utilizatori
├── shipment-service/      # Microserviciu dosare import/export
├── frontend/              # React SPA
├── docker-compose.yml     # Orchestrare containere
├── .env                   # Variabile de mediu
└── README.md
```

## Roluri

- **ADMIN** (comisionarul vamal): gestionează clienți, dosare, documente, răspunde la chat
- **CLIENT** (firma/persoana fizică): vede dosarele proprii, uploadează documente, pune întrebări

## Statusuri dosar

`NOU` → `IN_LUCRU` → `DOCUMENTE_INCOMPLETE` → `DEPUS` → `LIBER_DE_VAMA` → `FINALIZAT`

Se poate marca și `ANULAT` din orice stare.
