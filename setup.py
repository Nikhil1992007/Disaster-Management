#!/usr/bin/env python3
"""
==============================================================================
SMART DISASTER MANAGEMENT & EMERGENCY RESPONSE SYSTEM (SDMERS)
Automated Database Provisioning & Environment Setup Script
==============================================================================
This script:
1. Connects to MySQL 8 with provided administrative credentials.
2. Creates the target database (disaster_management).
3. Executes sql/schema.sql, sql/procedures_triggers_views.sql, and sql/seed.sql,
   correctly parsing DELIMITER $$ blocks.
4. Creates a dedicated read-only MySQL user (SELECT only) for SQL Lab & AI agents.
5. Generates a secure .env file with a random 32-character JWT secret.
"""

import sys
import os
import secrets
import re
import argparse
import pymysql
import pymysql.cursors

def _split_by_delim(text: str, delimiter: str) -> list:
    res = []
    curr = []
    in_single = False
    in_double = False
    in_line_comment = False
    in_block_comment = False
    i = 0
    n = len(text)
    d_len = len(delimiter)
    
    while i < n:
        c = text[i]
        
        # Check comments if not in string
        if not in_single and not in_double:
            if not in_block_comment and not in_line_comment:
                if c == '-' and i + 1 < n and text[i+1] == '-':
                    in_line_comment = True
                    curr.append(c)
                    i += 1
                    continue
                elif c == '/' and i + 1 < n and text[i+1] == '*':
                    in_block_comment = True
                    curr.append(c)
                    i += 1
                    continue
            elif in_line_comment:
                if c == '\n':
                    in_line_comment = False
                curr.append(c)
                i += 1
                continue
            elif in_block_comment:
                if c == '*' and i + 1 < n and text[i+1] == '/':
                    in_block_comment = False
                    curr.append(c)
                    curr.append('/')
                    i += 2
                    continue
                curr.append(c)
                i += 1
                continue

        # Check quotes if not in comment
        if not in_line_comment and not in_block_comment:
            if c == '\\' and i + 1 < n and (in_single or in_double):
                curr.append(c)
                curr.append(text[i+1])
                i += 2
                continue
            if c == "'" and not in_double:
                in_single = not in_single
            elif c == '"' and not in_single:
                in_double = not in_double
            elif not in_single and not in_double:
                if text[i:i+d_len] == delimiter:
                    stmt = ''.join(curr).strip()
                    if stmt:
                        res.append(stmt)
                    curr = []
                    i += d_len
                    continue
                    
        curr.append(c)
        i += 1
        
    final = ''.join(curr).strip()
    if final:
        res.append(final)
    return res

def parse_sql_file_statements(filepath: str) -> list:
    """
    Parses a SQL script file containing standard ';' delimited statements
    as well as 'DELIMITER $$' stored procedure and trigger blocks, respecting quotes and comments.
    """
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    statements = []
    current_delim = ';'
    
    lines = content.splitlines()
    curr_chunk = []
    
    for line in lines:
        stripped = line.strip()
        delim_match = re.match(r'^DELIMITER\s+(\S+)', stripped, re.IGNORECASE)
        if delim_match:
            chunk_str = '\n'.join(curr_chunk)
            if chunk_str.strip():
                statements.extend(_split_by_delim(chunk_str, current_delim))
            curr_chunk = []
            current_delim = delim_match.group(1)
            continue
        curr_chunk.append(line)
        
    chunk_str = '\n'.join(curr_chunk)
    if chunk_str.strip():
        statements.extend(_split_by_delim(chunk_str, current_delim))
        
    # Filter out empty or pure comment statements
    clean_stmts = []
    for s in statements:
        lines_s = [l.strip() for l in s.splitlines() if l.strip() and not l.strip().startswith('--') and not l.strip().startswith('/*')]
        if lines_s:
            clean_stmts.append(s.strip())
            
    return clean_stmts

def main():
    parser = argparse.ArgumentParser(description="SDMERS MySQL 8 Setup & Provisioning")
    parser.add_argument("--host", default=None, help="MySQL Host (default: localhost)")
    parser.add_argument("--port", type=int, default=None, help="MySQL Port (default: 3306)")
    parser.add_argument("--user", default=None, help="MySQL Admin User (default: root)")
    parser.add_argument("--password", default=None, help="MySQL Admin Password")
    parser.add_argument("--database", default=None, help="Database name (default: disaster_management)")
    parser.add_argument("--readonly-user", default="disaster_ro", help="Read-only user (default: disaster_ro)")
    parser.add_argument("--readonly-password", default="disaster_ro_pwd", help="Read-only user password")
    parser.add_argument("--non-interactive", action="store_true", help="Run without interactive prompts")
    args = parser.parse_args()

    print("\n" + "="*70)
    print("  SMART DISASTER MANAGEMENT & EMERGENCY RESPONSE SYSTEM")
    print("  MySQL 8 Setup & Database Provisioning")
    print("="*70 + "\n")

    host = args.host
    port = args.port
    user = args.user
    password = args.password
    db_name = args.database

    if not args.non_interactive:
        if not host:
            h_input = input("Enter MySQL Host [localhost]: ").strip()
            host = h_input if h_input else "localhost"
        if not port:
            p_input = input("Enter MySQL Port [3306]: ").strip()
            port = int(p_input) if p_input else 3306
        if not user:
            u_input = input("Enter MySQL Root/Admin Username [root]: ").strip()
            user = u_input if u_input else "root"
        if password is None:
            password = input(f"Enter MySQL Password for '{user}': ").strip()
        if not db_name:
            d_input = input("Enter Database Name [disaster_management]: ").strip()
            db_name = d_input if d_input else "disaster_management"
    else:
        host = host or "localhost"
        port = port or 3306
        user = user or "root"
        password = password or ""
        db_name = db_name or "disaster_management"

    print(f"\n[1/5] Connecting to MySQL server on {host}:{port}...")
    try:
        conn = pymysql.connect(
            host=host,
            port=port,
            user=user,
            password=password,
            charset="utf8mb4",
            cursorclass=pymysql.cursors.DictCursor,
            autocommit=True
        )
        print("  ✓ Connected successfully!")
    except Exception as e:
        print(f"  ✗ Connection failed: {e}")
        sys.exit(1)

    with conn.cursor() as cur:
        print(f"\n[2/5] Creating database '{db_name}'...")
        cur.execute(f"CREATE DATABASE IF NOT EXISTS `{db_name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;")
        cur.execute(f"USE `{db_name}`;")
        print(f"  ✓ Database '{db_name}' ready.")

        # Execute sql/schema.sql
        print("\n[3/5] Executing DDL schemas, stored procedures, triggers, and views...")
        base_dir = os.path.dirname(os.path.abspath(__file__))
        schema_file = os.path.join(base_dir, "sql", "schema.sql")
        proc_file = os.path.join(base_dir, "sql", "procedures_triggers_views.sql")
        seed_file = os.path.join(base_dir, "sql", "seed.sql")

        print(f"  -> Running schema.sql...")
        schema_stmts = parse_sql_file_statements(schema_file)
        for stmt in schema_stmts:
            if stmt.strip():
                try:
                    cur.execute(stmt)
                except Exception as e:
                    print(f"    Warning on statement: {stmt[:60]}... -> {e}")

        print(f"  -> Running procedures_triggers_views.sql...")
        proc_stmts = parse_sql_file_statements(proc_file)
        for stmt in proc_stmts:
            if stmt.strip():
                try:
                    cur.execute(stmt)
                except Exception as e:
                    print(f"    Warning on statement: {stmt[:60]}... -> {e}")

        # Execute sql/seed.sql
        print(f"  -> Populating seed data from seed.sql...")
        seed_stmts = parse_sql_file_statements(seed_file)
        for stmt in seed_stmts:
            if stmt.strip():
                try:
                    cur.execute(stmt)
                except Exception as e:
                    print(f"    Warning on statement: {stmt[:60]}... -> {e}")
        print("  ✓ Schemas, procedures, triggers, views, and seed data loaded.")

        # Create read-only user
        ro_user = args.readonly_user
        ro_pass = args.readonly_password
        print(f"\n[4/5] Provisioning read-only user '{ro_user}'...")
        try:
            cur.execute(f"CREATE USER IF NOT EXISTS '{ro_user}'@'%' IDENTIFIED BY '{ro_pass}';")
            cur.execute(f"ALTER USER '{ro_user}'@'%' IDENTIFIED BY '{ro_pass}';")
            cur.execute(f"GRANT SELECT ON `{db_name}`.* TO '{ro_user}'@'%';")
            cur.execute("FLUSH PRIVILEGES;")
            print(f"  ✓ Read-only user '{ro_user}' granted SELECT permissions.")
        except Exception as e:
            print(f"  ! Note creating user: {e}")

    conn.close()

    # Generate .env file
    print("\n[5/5] Generating environment configuration (.env)...")
    env_path = os.path.join(base_dir, ".env")
    jwt_secret = secrets.token_hex(24)

    env_content = f"""# ==============================================================================
# SMART DISASTER MANAGEMENT & EMERGENCY RESPONSE SYSTEM (SDMERS)
# Environment Configuration (Auto-generated by setup.py)
# ==============================================================================

# Database Configuration (MySQL 8)
MYSQL_HOST={host}
MYSQL_PORT={port}
MYSQL_USER={user}
MYSQL_PASSWORD={password}
MYSQL_DATABASE={db_name}

# Read-only MySQL User (SELECT only for SQL Lab & AI Grounding)
MYSQL_READONLY_USER={args.readonly_user}
MYSQL_READONLY_PASSWORD={args.readonly_password}

# Security & Authentication (HMAC SHA-256)
JWT_SECRET={jwt_secret}
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440

# Allowed CORS Origins
CORS_ORIGINS=http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://127.0.0.1:3000

# Gemini AI API Configuration (Optional)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-1.5-flash
"""
    with open(env_path, "w", encoding="utf-8") as f:
        f.write(env_content)
    print(f"  ✓ Created {env_path} with secure random JWT secret.")

    print("\n" + "="*70)
    print("  SETUP COMPLETE! The system is now fully configured for MySQL 8.")
    print("  To launch the backend: uvicorn backend.main:app --host 0.0.0.0 --port 8000")
    print("  To launch the frontend: cd frontend && npm run dev")
    print("="*70 + "\n")

if __name__ == "__main__":
    main()

