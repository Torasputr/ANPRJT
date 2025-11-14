from flask import Flask, Response, jsonify, request
import cv2
from ultralytics import YOLO
import re
from collections import Counter
import sqlite3
import serial
import serial.tools.list_ports
import time
import sys
import os
import shutil
import traceback
import pandas as pd
import json
from datetime import datetime
from flask_cors import CORS

app = Flask(__name__)

CORS(app)


BASE_DIR = getattr(sys, '_MEIPASS', os.path.abspath("."))

def _get_user_data_dir():
    appdata = os.getenv("APPDATA")
    if appdata:
        return os.path.join(appdata, "ANPRApp")
    xdg = os.getenv("XDG_DATA_HOME")
    if xdg:
        return os.path.join(xdg, "anprapp")
    return os.path.join(os.path.expanduser("~"), ".anpr_app")

USER_DATA_DIR = _get_user_data_dir()
os.makedirs(USER_DATA_DIR, exist_ok=True)

DATABASE = os.path.join(USER_DATA_DIR, 'anpr.db')

def ensure_runtime_database():
    packaged_db = os.path.join(BASE_DIR, 'database', 'anpr.db')
    if os.path.exists(DATABASE):
        return
    if os.path.exists(packaged_db):
        shutil.copy2(packaged_db, DATABASE)

ensure_runtime_database()
plate_model = YOLO(os.path.join(BASE_DIR, 'model/bestplate.pt'))
ocr_model = YOLO(os.path.join(BASE_DIR, 'model/bestOCR.pt'))
final_detected_plate = {"plate": "-", "camera": None}
plate_history = []
VOTING_WINDOW = 10
pending_weighing = None


serial_connection = None

# --- DATABASE INIT
def get_db_connection():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'superadmin'))
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS companies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        address_line1 TEXT
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS drivers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS goods (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        serial TEXT NOT NULL UNIQUE
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS vehicles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        plate TEXT NOT NULL UNIQUE,
        company_id INTEGER NOT NULL,
        driver TEXT NOT NULL,
        lambung TEXT,
        goods_id INTEGER,
        FOREIGN KEY (company_id) REFERENCES companies(id),
        FOREIGN KEY (goods_id) REFERENCES goods(id)
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS weighings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        vehicle_id INTEGER NOT NULL,
        weight1 REAL,
        weight2 REAL,
        net_weight REAL,
        weight1_time TEXT,
        time_in TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, 
        weight2_time TEXT,
        status TEXT DEFAULT 'in_progress',
        correction_of INTEGER,
        edited_by TEXT,
        edit_reason TEXT,
        created_by TEXT NOT NULL,
        printing_id INTEGER NOT NULL,
        FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
        FOREIGN KEY (correction_of) REFERENCES weighings(id)
    );
    """)


    cursor.execute("""
    CREATE TABLE IF NOT EXISTS company_profile (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        address_line1 TEXT
    );
    """)

    cursor.execute("SELECT COUNT(*) FROM users WHERE username = 'admin'")
    if cursor.fetchone()[0] == 0:
        cursor.execute("""
        INSERT INTO users (username, password, role) 
        VALUES ('admin', 'admin123', 'superadmin')
        """)
        print("[INIT] Default superadmin user created (admin / admin123)")

    conn.commit()
    conn.close()
    print("✅ Database initialized with final schema + default superadmin.")


# --- UTILS
def preprocess_plate(plate_img):
    return plate_img

def format_plate(text):
    text = re.sub(r'[^A-Z0-9]', '', text.upper())
    match = re.match(r'^([A-Z]{1,2})(\d{1,4})([A-Z]{2,3})$', text)
    if match:
        bagian1, angka, bagian2 = match.groups()
        return f"{bagian1} {angka} {bagian2}"
    return None

def ocr_plate(plate_img):
    ocr_results = ocr_model.predict(plate_img, conf=0.3, verbose=False)
    characters = []
    if len(ocr_results) > 0 and ocr_results[0].boxes is not None:
        for box in ocr_results[0].boxes:
            x1, y1, x2, y2 = map(int, box.xyxy[0])
            cls_id = int(box.cls[0].cpu().numpy())
            character = ocr_model.names[cls_id]
            characters.append((x1, character))
    characters = sorted(characters, key=lambda x: x[0])
    plate_text = ''.join([char for (_, char) in characters])
    return format_plate(plate_text) if plate_text else "-"

def get_or_create(table, column, value, extra_column=None, extra_value=None, unique_key=None):
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()

    if unique_key:
        cursor.execute(f"SELECT id FROM {table} WHERE {unique_key} = ?", (extra_value,))
    else:
        cursor.execute(f"SELECT id FROM {table} WHERE {column} = ?", (value,))
    result = cursor.fetchone()
    if result:
        conn.close()
        return result[0]

    if extra_column and extra_value:
        cursor.execute(
            f"INSERT INTO {table} ({column}, {extra_column}) VALUES (?, ?)",
            (value, extra_value)
        )
    else:
        cursor.execute(f"INSERT INTO {table} ({column}) VALUES (?)", (value,))
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return new_id

# --- CAMERA STREAMS
def generate_frames_raw(camera_id):
    cap = cv2.VideoCapture(camera_id)
    while True:
        success, frame = cap.read()
        if not success:
            continue
        ret, buffer = cv2.imencode('.jpg', frame)
        if not ret:
            continue
        yield (b'--frame\r\nContent-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')


def generate_frames_infer(camera_id):
    cap = cv2.VideoCapture(camera_id)
    global final_detected_plate, plate_history

    # Pastikan final_detected_plate dalam format dict
    if not isinstance(final_detected_plate, dict):
        final_detected_plate = {"plate": "-", "camera": None}

    while True:
        if cap is None or not cap.isOpened():
            continue
        success, frame = cap.read()
        if not success:
            continue

        original_frame = frame.copy()
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        gray_3ch = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)

        results = plate_model.predict(gray_3ch, conf=0.5, verbose=False)

        for box in results[0].boxes.xyxy:
            x1, y1, x2, y2 = map(int, box)
            height, width = original_frame.shape[:2]
            x1, x2 = max(0, x1), min(width - 1, x2)
            y1, y2 = max(0, y1), min(height - 1, y2)

            if x2 > x1 and y2 > y1:
                plate_img = gray[y1:y2, x1:x2]
                plate_img = cv2.cvtColor(plate_img, cv2.COLOR_GRAY2BGR)
                text = ocr_plate(plate_img)

                if text and text != "-":
                    plate_history.append(text)
                    if len(plate_history) > VOTING_WINDOW:
                        plate_history.pop(0)
                    if len(plate_history) == VOTING_WINDOW:
                        counter = Counter(plate_history)
                        voted_plate = counter.most_common(1)[0][0]
                        final_detected_plate["plate"] = voted_plate
                        final_detected_plate["camera"] = camera_id
                        print(f"[DETECTED] Final plate: {voted_plate} from camera {camera_id}")
                        plate_history.clear()

                cv2.putText(original_frame, text, (x1, y1 - 10),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 0), 2)
                cv2.rectangle(original_frame, (x1, y1), (x2, y2), (0, 255, 0), 2)

        ret, buffer = cv2.imencode('.jpg', original_frame)
        if not ret:
            continue
        yield (b'--frame\r\nContent-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')
        
# --- SERIAL STUFFS
def setup_serial(port_name, baudrate=9600):
    global serial_connection
    try:
        serial_connection = serial.Serial(port=port_name, baudrate=baudrate, timeout=1)
        print(f"[SERIAL] Connected to {port_name}")
    except Exception as e:
        print(f"[SERIAL] Failed to connect: {e}")

def create_weighing_snapshot(vehicle_id, weight1=None, weight2=None, net_weight=None):
    conn = get_db_connection()
    vehicle = conn.execute("SELECT * FROM vehicles WHERE id = ?", (vehicle_id,)).fetchone()
    if not vehicle:
        conn.close()
        return False

    conn.execute("""
    INSERT INTO weighings (vehicle_id, driver_id, goods_id, weight1, weight2, net_weight)
    VALUES (?, ?, ?, ?, ?, ?)
    """, (
        vehicle["id"],
        vehicle["driver_id"],
        vehicle["goods_id"],
        weight1,
        weight2,
        net_weight
    ))

    conn.commit()
    conn.close()
    return True

# --- API ROUTES
@app.route('/list-cameras')
def list_cameras():
    available_cameras = []
    for i in range(5):
        test_cap = cv2.VideoCapture(i)
        if test_cap.read()[0]:
            available_cameras.append({"id": i, "name": f"Kamera {i}"})
        test_cap.release()
    return jsonify(available_cameras)

@app.route('/list-ports')
def list_ports():
    ports = serial.tools.list_ports.comports()
    return jsonify([{"device": p.device, "description": p.description} for p in ports])

@app.route('/test-port/<port_name>')
def test_port(port_name):
    try:
        test_serial = serial.Serial(port=port_name, baudrate=9600, timeout=1)
        test_serial.close()
        return jsonify({"status": "success"})
    except Exception as e:
        return jsonify({"status": "failed", "reason": str(e)})

@app.route('/test-port-gate/<port_name>')
def test_port_gate(port_name):
    try:
        ser = serial.Serial(port=port_name, baudrate=9600, timeout=1)
        for command in ['X', 'X', 'A', 'B', 'C', 'D']:
            ser.write(command.encode())
            ser.readline()
        ser.close()
        return jsonify({"status": "success"})
    except Exception as e:
        return jsonify({"status": "failed", "reason": str(e)})

@app.route('/video_feed_raw/<int:camera_id>')
def video_feed_raw(camera_id):
    return Response(
        generate_frames_raw(camera_id),
        mimetype='multipart/x-mixed-replace; boundary=frame'
    )
@app.route('/video_feed_infer/<int:camera_id>')
def video_feed_infer(camera_id):
    return Response(
        generate_frames_infer(camera_id),
        mimetype='multipart/x-mixed-replace; boundary=frame'
    )


@app.route("/final_plate")
def final_plate():
    return jsonify(final_detected_plate)

@app.route('/reset_plate', methods=['POST'])
def reset_plate():
    global final_detected_plate
    final_detected_plate = {"plate": "-", "camera": None}
    plate_history.clear()
    return jsonify({"status": "reset_success"})

@app.route('/register_plate', methods=['POST'])
def register_plate():
    data = request.get_json()
    plate, company, status = data.get("plate"), data.get("company"), data.get("status", "visit")
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("INSERT INTO vehicles (plate, company, status) VALUES (?, ?, ?)", (plate, company, status))
    conn.commit()
    conn.close()
    return jsonify({"status": "success"})

@app.route("/check_plate_status/<plate>")
def check_plate_status(plate):
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()

    cursor.execute("SELECT id FROM vehicles WHERE plate = ?", (plate,))
    vehicle = cursor.fetchone()
    if not vehicle:
        conn.close()
        return jsonify({"status": "new"}) 

    vehicle_id = vehicle[0]

    cursor.execute("""
        SELECT id FROM weighings 
        WHERE vehicle_id = ? AND weight1 IS NOT NULL AND weight2 IS NULL
        ORDER BY id DESC LIMIT 1
    """, (vehicle_id,))
    in_progress = cursor.fetchone()

    if in_progress:
        conn.close()
        return jsonify({
            "status": "in_progress",
            "weighing_id": in_progress[0]
        })

    conn.close()
    return jsonify({"status": "not_in_progress"})


@app.route('/get_vehicle_detail/<plate>')
def get_vehicle_detail(plate):
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT v.plate, c.name as company, v.driver, g.name as goods, v.lambung
        FROM vehicles v
        LEFT JOIN companies c ON v.company_id = c.id
        LEFT JOIN goods g ON v.goods_id = g.id
        WHERE v.plate = ?
    """, (plate,))
    result = cursor.fetchone()
    conn.close()

    if result:
        return jsonify({
            "plate": result[0],
            "company": result[1],
            "driver": result[2],
            "goods": result[3],
            "lambung": result[4]
        })
    else:
        return jsonify({"success": False, "message": "Kendaraan tidak ditemukan"}), 404

@app.route("/get_tiket/<plate>", methods=["GET"])
def get_tiket(plate):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Ambil detail kendaraan
        cursor.execute("SELECT * FROM vehicles WHERE plate = ?", (plate,))
        vehicle = cursor.fetchone()

        if not vehicle:
            return jsonify({"success": False, "message": "Kendaraan tidak ditemukan"}), 404

        # Ambil detail penimbangan
        cursor.execute("""
            SELECT w.id, w.weight1, w.weight2, w.net_weight, w.weight1_time, w.weight2_time,
                   v.plate, c.name AS company, g.name AS goods, v.driver
            FROM weighings w
            JOIN vehicles v ON w.vehicle_id = v.id
            LEFT JOIN companies c ON v.company_id = c.id
            LEFT JOIN goods g ON v.goods_id = g.id
            WHERE v.plate = ? AND w.weight1 IS NOT NULL AND w.weight2 IS NOT NULL
            ORDER BY w.id DESC LIMIT 1
        """, (plate,))
        ticket_data = cursor.fetchone()

        if not ticket_data:
            return jsonify({"success": False, "message": "Tiket penimbangan tidak ditemukan"}), 404

        ticket = {
            "ticket_number": ticket_data[0],  # ID tiket
            "plate": ticket_data[6],
            "company": ticket_data[7],
            "goods": ticket_data[8],
            "driver": ticket_data[9],
            "weight1": ticket_data[1],
            "weight2": ticket_data[2],
            "net_weight": ticket_data[3],
            "time1": ticket_data[4],
            "time2": ticket_data[5],
            "admin": "Admin",
        }

        conn.close()
        return jsonify({"success": True, "ticket": ticket})

    except Exception as e:
        print("[ERROR] Gagal mengambil data tiket:", e)
        return jsonify({"success": False, "message": "Terjadi kesalahan pada server"}), 500


@app.route("/check_plate_in_weighings/<plate>", methods=["GET"])
def check_plate_in_weighings(plate):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Query to check if the plate exists in weighings and its status is in_progress
        cursor.execute("""
            SELECT status FROM weighings 
            JOIN vehicles ON weighings.vehicle_id = vehicles.id 
            WHERE vehicles.plate = ? AND weighings.status = 'in_progress'
        """, (plate,))
        result = cursor.fetchone()

        if result:
            return jsonify({"success": True, "status": result[0]}), 200
        else:
            return jsonify({"success": False, "message": "Plat tidak ditemukan atau tidak dalam status in_progress"}), 404
    except Exception as e:
        print("[ERROR] Error checking plate in weighings:", e)
        return jsonify({"success": False, "message": "Internal error"}), 500

@app.route("/save-first-weight", methods=["POST"])
def save_first_weight():
    data = request.get_json()
    plate = data.get("plate")
    weight = data.get("weight")
    timestamp = data.get("timestamp")
    username = data.get("username")
    
    if not plate or weight is None or not timestamp:
        return jsonify({"success": False, "message": "Data tidak lengkap"}), 400

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Cek apakah kendaraan dengan plat ini ada
        cursor.execute("SELECT id FROM vehicles WHERE plate = ?", (plate,))
        vehicle = cursor.fetchone()
        if not vehicle:
            return jsonify({"success": False, "message": "Kendaraan tidak ditemukan"}), 404

        vehicle_id = vehicle["id"] if isinstance(vehicle, sqlite3.Row) else vehicle[0]

        # Hapus entri kosong sebelumnya
        cursor.execute("""
            DELETE FROM weighings
            WHERE vehicle_id = ? AND weight1 IS NULL
        """, (vehicle_id,))

        # Ambil tanggal dari timestamp
        current_date = timestamp[:10]  # Format: 'YYYY-MM-DD'

        # Ambil printing_id terakhir pada tanggal yang sama
        cursor.execute("""
            SELECT printing_id FROM weighings
            WHERE DATE(weight1_time) = ?
            ORDER BY printing_id DESC LIMIT 1
        """, (current_date,))
        last = cursor.fetchone()
        last_printing_id = last["printing_id"] if last else 0
        new_printing_id = last_printing_id + 1

        # Insert data baru
        cursor.execute("""
            INSERT INTO weighings (vehicle_id, weight1, weight1_time, created_by, printing_id)
            VALUES (?, ?, ?, ?, ?)
        """, (vehicle_id, weight, timestamp, username, new_printing_id))

        weighing_id = cursor.lastrowid
        conn.commit()
        conn.close()

        return jsonify({
            "success": True,
            "message": "Berat pertama disimpan",
            "id": weighing_id,
            "printing_id": new_printing_id
        })

    except Exception as e:
        print("[ERROR SAVE FIRST WEIGHT]", e)
        traceback.print_exc()
        return jsonify({"success": False, "message": "Internal error"}), 500

@app.route("/get_first_weight_info/<plate>", methods=["GET"])
def get_first_weight_info(plate):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Query untuk mengambil berat pertama dan waktu timbang pertama
        cursor.execute("""
            SELECT weight1, weight1_time FROM weighings
            WHERE vehicle_id = (SELECT id FROM vehicles WHERE plate = ?)
            AND weight1 IS NOT NULL
            ORDER BY id DESC LIMIT 1
        """, (plate,))
        data = cursor.fetchone()

        if data:
            weight1, weight1_time = data
            return jsonify({
                "success": True,
                "weight1": weight1,
                "weight1_time": weight1_time
            })
        else:
            return jsonify({"success": False, "message": "Data berat pertama tidak ditemukan"}), 404

    except Exception as e:
        print("[ERROR] Gagal ambil data berat pertama:", e)
        return jsonify({"success": False, "message": "Internal server error"}), 500

import traceback

@app.route("/save-second-weight", methods=["POST"])
def save_second_weight():
    data = request.get_json()
    plate = data.get("plate")
    weight = data.get("weight")
    timestamp = data.get("timestamp")

    if not plate or weight is None or not timestamp:
        return jsonify({"success": False, "message": "Data tidak lengkap"}), 400

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Ambil ID kendaraan berdasarkan plat nomor
        cursor.execute("SELECT id FROM vehicles WHERE plate = ?", (plate,))
        vehicle = cursor.fetchone()
        if not vehicle:
            return jsonify({"success": False, "message": "Kendaraan tidak ditemukan"}), 404

        vehicle_id = vehicle["id"] if isinstance(vehicle, sqlite3.Row) else vehicle[0]
        print(f"[DEBUG] Vehicle ID for plate {plate}: {vehicle_id}")

        # Cari baris terakhir di tabel 'weighings' yang belum punya berat kedua
        cursor.execute("""
            SELECT id, weight1 FROM weighings
            WHERE vehicle_id = ? AND weight2 IS NULL
            ORDER BY id DESC
            LIMIT 1
        """, (vehicle_id,))
        weighing = cursor.fetchone()

        if not weighing:
            return jsonify({"success": False, "message": "Data penimbangan tidak ditemukan"}), 404

        weighing_id = weighing["id"] if isinstance(weighing, sqlite3.Row) else weighing[0]
        weight1 = weighing["weight1"]
        print(f"[DEBUG] Weighing ID: {weighing_id}, Weight1: {weight1}")

        # Kalkulasi net_weight
        net_weight = abs(weight - weight1)

        cursor.execute("""
            UPDATE weighings
            SET weight2 = ?, weight2_time = ?, net_weight = ?, status = 'done'
            WHERE id = ?
        """, (weight, timestamp, net_weight, weighing_id))

        conn.commit()
        conn.close()

        return jsonify({"success": True, "message": "Berat kedua disimpan dan status diubah menjadi done", "id": weighing_id})

    except Exception as e:
        print("[ERROR SAVE SECOND WEIGHT]", e)
        traceback.print_exc()  # ✅ CETAK FULL ERROR TRACEBACK
        return jsonify({"success": False, "message": "Internal error"}), 500


@app.route('/get_recent_history')
def get_recent_history():
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT v.plate, c.name, w.weight1, w.weight2, w.net_weight, 
               w.weight1_time, w.weight2_time, w.status
        FROM weighings w
        JOIN vehicles v ON w.vehicle_id = v.id
        JOIN companies c ON v.company_id = c.id
        ORDER BY w.id DESC
        LIMIT 5
    """)
    rows = cursor.fetchall()
    conn.close()

    return jsonify([
        {
            "plate": r[0],
            "company": r[1],
            "weight1": r[2],
            "weight2": r[3],
            "net_weight": r[4],
            "timestamp1": r[5],
            "timestamp2": r[6],
            "status": r[7],
        }
        for r in rows
    ])

@app.route('/open-port-gate', methods=['POST'])
def open_port_gate():
    global serial_connection
    data = request.get_json()
    port_name = data.get('portGate')

    try:
        if serial_connection is None or not serial_connection.is_open:
            serial_connection = serial.Serial(port=port_name, baudrate=9600, timeout=1)
            print(f"[SERIAL] Port {port_name} opened successfully.")
            return jsonify({"status": "opened"})
        else:
            return jsonify({"status": "already_open"})
    except Exception as e:
        print(f"[SERIAL] Failed to open port: {e}")
        return jsonify({"status": "failed", "reason": str(e)}), 500

@app.route('/close-port-gate', methods=['POST'])
def close_port_gate():
    global serial_connection
    try:
        if serial_connection and serial_connection.is_open:
            serial_connection.close()
            print(f"[SERIAL] Port closed successfully.")
            return jsonify({"status": "closed"})
        else:
            return jsonify({"status": "already_closed"})
    except Exception as e:
        print(f"[SERIAL] Failed to close port: {e}")
        return jsonify({"status": "failed", "reason": str(e)}), 500


@app.route('/read-sensor/<port_name>')
def read_sensor(port_name):
    global serial_connection
    try:
        if serial_connection is None or not serial_connection.is_open:
            serial_connection = serial.Serial(port=port_name, baudrate=9600, timeout=1)
            time.sleep(0.1)

        serial_connection.reset_input_buffer()
        time.sleep(0.1)

        status = serial_connection.readline().decode('utf-8').strip()

        print(f"[SENSOR][READ] {status}")
        return jsonify({"status": status})
    except Exception as e:
        print("[ERROR] Read sensor:", e)
        return jsonify({"status": ""})

@app.route('/send-gate-a', methods=['POST'])
def send_gate_a():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'A')
            print("[GATE] Sent command 'A'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-b', methods=['POST'])
def send_gate_b():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'B')
            print("[GATE] Sent command 'B'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})


@app.route('/send-gate-c', methods=['POST'])
def send_gate_c():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'C')
            print("[GATE] Sent command 'C'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-d', methods=['POST'])
def send_gate_d():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'D')
            print("[GATE] Sent command 'D'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-e', methods=['POST'])
def send_gate_e():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'E')
            print("[GATE] Sent command 'E'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-f', methods=['POST'])
def send_gate_f():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'F')
            print("[GATE] Sent command 'F'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-g', methods=['POST'])
def send_gate_g():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'G')
            print("[GATE] Sent command 'G'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-h', methods=['POST'])
def send_gate_h():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'H')
            print("[GATE] Sent command 'H'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-i', methods=['POST'])
def send_gate_i():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'I')
            print("[GATE] Sent command 'I'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-j', methods=['POST'])
def send_gate_j():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'J')
            print("[GATE] Sent command 'J'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-k', methods=['POST'])
def send_gate_k():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'K')
            print("[GATE] Sent command 'K'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/send-gate-l', methods=['POST'])
def send_gate_l():
    global serial_connection
    if serial_connection and serial_connection.is_open:
        try:
            time.sleep(2)
            serial_connection.write(b'L')
            print("[GATE] Sent command 'L'")
            return jsonify({"status": "success"})
        except Exception as e:
            print(f"[GATE ERROR] {e}")
    return jsonify({"status": "failed"})

@app.route('/read-weight/<port_name>')
def read_weight(port_name):
    try:
        ser = serial.Serial(port=port_name, baudrate=9600, timeout=1)
        ser.reset_input_buffer()
        time.sleep(1)

        combined_data = ""

        # Flexible patterns to capture weight in many formats.
        # 1) Prefer numbers followed by 'kg' (e.g., "ST,GS +012345 kg", "+12345kg", "12.345 kg")
        pattern_with_unit = re.compile(r'([-+]?\d[\d\s\.,]*)\s*(?:kg)\b', re.IGNORECASE)
        # 2) Fallback to a standalone plausible number (4-6 digits or 1-3 + thousand groups), optional decimals
        #    Handles: "ST,GS 012345", "W=12,345", "  12.345 ", etc.
        pattern_number = re.compile(r'\b([-+]?\d{1,3}(?:[\s\.,]\d{3})+|[-+]?\d{4,6})(?:[\.,]\d+)?\b')

        def extract_candidates(text: str):
            candidates = []
            # Try with unit first
            for m in pattern_with_unit.finditer(text):
                candidates.append(m.group(1))
            # If none with unit, try generic numbers
            if not candidates:
                for m in pattern_number.finditer(text):
                    candidates.append(m.group(1))
            return candidates

        for _ in range(8):
            line = ser.readline().decode('utf-8', errors='ignore').strip()
            print(f"[TIMBANGAN][FRAG] {line}")
            combined_data += (" " + line)

            # Attempt to extract as soon as possible
            candidates = extract_candidates(combined_data)
            for raw in reversed(candidates):  # prefer the most recent
                digits_only = re.sub(r'[^0-9]', '', raw)
                if not digits_only:
                    continue
                try:
                    weight_value = int(digits_only)
                except ValueError:
                    continue
                # Basic sanity range; adjust as needed
                if 0 < weight_value < 200000:
                    print(f"[TIMBANGAN][VALID] {weight_value}")
                    ser.close()
                    return jsonify({"weight": weight_value})

        ser.close()
        print(f"[TIMBANGAN][FAILED] Combined: {combined_data}")
        return jsonify({"weight": None})
    except Exception as e:
        print(f"[TIMBANGAN ERROR] {e}")
        return jsonify({"weight": None})

@app.route('/list_vehicles')
def list_vehicles():
    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute('''
            SELECT 
                v.plate, 
                c.name AS company, 
                v.driver, 
                g.name AS goods,
                (
                    SELECT w.status 
                    FROM weighings w 
                    WHERE w.vehicle_id = v.id 
                    ORDER BY w.id DESC 
                    LIMIT 1
                ) AS status
            FROM vehicles v
            JOIN companies c ON v.company_id = c.id
            LEFT JOIN goods g ON v.goods_id = g.id
        ''')
        rows = cursor.fetchall()
        conn.close()

        return jsonify([
            {
                "plate": r[0],
                "company": r[1],
                "driver": r[2] or "-",
                "goods": r[3] or "-",
                "status": r[4] or "Belum Ditimbang"
            }
            for r in rows
        ])
    except Exception as e:
        print("[ERROR list_vehicles]", e)
        return jsonify({"success": False, "message": "Internal server error"}), 500

@app.route('/companies')
def list_companies():
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("SELECT id, name FROM companies")
    rows = cursor.fetchall()
    conn.close()

    return jsonify([{"id": r[0], "name": r[1]} for r in rows])



@app.route('/goods')
def list_goods():
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, serial FROM goods")
    rows = cursor.fetchall()
    conn.close()

    return jsonify([{
        "id": r[0],
        "name": r[1],
        "serial": r[2]
    } for r in rows])


@app.route('/drivers')
def list_drivers():
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("SELECT id, name FROM drivers")
    rows = cursor.fetchall()
    conn.close()

    return jsonify([{"id": r[0], "name": r[1]} for r in rows])

@app.post("/register-vehicle")
def register_vehicle():
    try:
        data = request.json
        plate = data.get("plate")
        lambung = data.get("lambung")
        company = data.get("company")
        driver = data.get("driver")
        goods = data.get("goods")
        serial = data.get("serial")  # optional

        if not all([plate, lambung, company, driver, goods]):
            return jsonify({"success": False, "message": "Field tidak lengkap"}), 400

        # Tambah company jika belum ada
        company_id = get_or_create("companies", "name", company)

        # Tambah barang jika barang baru
        goods_id = get_or_create("goods", "name", goods, extra_column="serial", extra_value=serial)

        # Tambah kendaraan
        with sqlite3.connect(DATABASE) as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO vehicles (plate, lambung, company_id, goods_id, driver)
                VALUES (?, ?, ?, ?, ?)
            """, (plate, lambung, company_id, goods_id, driver))
            conn.commit()

        return jsonify({"success": True})
    
    except Exception as e:
        print("REGISTER VEHICLE ERROR:", e)
        return jsonify({"success": False, "message": str(e)}), 500

@app.route("/upload-vehicles-excel", methods=["POST"])
def upload_vehicles_excel():
    try:
        file = request.files.get("file")
        if not file:
            return jsonify({"success": False, "message": "File tidak ditemukan"}), 400

        df = pd.read_excel(file)

        required_cols = ["plate", "lambung", "company", "item_code"]
        for col in required_cols:
            if col not in df.columns:
                return jsonify({"success": False, "message": f"Kolom '{col}' tidak ada di file"}), 400

        with sqlite3.connect(DATABASE) as conn:
            cursor = conn.cursor()
            success_count = 0
            failed_entries = []

            for index, row in df.iterrows():
                plate = str(row["plate"]).strip()
                lambung = str(row["lambung"]).strip()
                company = str(row["company"]).strip()
                driver = str(row["driver"]).strip() if not pd.isna(row["driver"]) else "-"
                goods_name = str(row["goods_name"]).strip() if not pd.isna(row["goods_name"]) else None
                item_code = str(row["item_code"]).strip()

                if not plate or not lambung or not company or not item_code:
                    failed_entries.append((index+2, "Field wajib kosong"))
                    continue

                # Cek apakah plate sudah ada
                cursor.execute("SELECT id FROM vehicles WHERE plate = ?", (plate,))
                if cursor.fetchone():
                    failed_entries.append((index+2, f"Plate {plate} sudah ada"))
                    continue

                # Get or create company
                company_id = get_or_create("companies", "name", company)

                # Get or create goods by item_code
                goods_id = get_or_create(
                    "goods", "name", goods_name or item_code,
                    extra_column="serial", extra_value=item_code,
                    unique_key="serial"
                )

                # Insert vehicle
                cursor.execute("""
                    INSERT INTO vehicles (plate, lambung, company_id, goods_id, driver)
                    VALUES (?, ?, ?, ?, ?)
                """, (plate, lambung, company_id, goods_id, driver))
                success_count += 1

            conn.commit()

        return jsonify({
            "success": True,
            "inserted": success_count,
            "failed": failed_entries,
            "message": f"{success_count} kendaraan berhasil diimport"
        })

    except Exception as e:
        print("[UPLOAD VEHICLE EXCEL ERROR]", e)
        return jsonify({"success": False, "message": str(e)}), 500

@app.route("/init-weighing", methods=["POST"])
def init_weighing():
    data = request.get_json()
    plate = data.get("plate")
    created_by = data.get("created_by")

    if not plate or not created_by:
        return jsonify({"status": "error", "message": "Invalid input"}), 400

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("SELECT id FROM vehicles WHERE plate = ?", (plate,))
        result = cursor.fetchone()
        if not result:
            return jsonify({"status": "error", "message": "Kendaraan tidak ditemukan"}), 404

        vehicle_id = result["id"] if isinstance(result, sqlite3.Row) else result[0]

        cursor.execute("""
            INSERT INTO weighings (vehicle_id, created_by)
            VALUES (?, ?)
        """, (vehicle_id, created_by))

        conn.commit()
        return jsonify({"status": "success"})
    except Exception as e:
        print("[ERROR][INIT-WEIGHING]", e)
        return jsonify({"status": "error", "message": str(e)}), 500


@app.route('/list_full_history')
def list_full_history():
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT w.id, v.plate, c.name, gd.name, v.driver,
            w.status, w.weight1, w.weight1_time, w.weight2, w.weight2_time, w.net_weight, w.created_by
        FROM weighings w
        JOIN vehicles v ON w.vehicle_id = v.id
        LEFT JOIN companies c ON v.company_id = c.id
        LEFT JOIN goods gd ON v.goods_id = gd.id        
        ORDER BY w.id DESC
    """)
    rows = cursor.fetchall()
    conn.close()

    return jsonify([
        {
            "id": r[0],
            "plate": r[1],
            "company": r[2],
            "goods": r[3],
            "driver": r[4],
            "status": r[5],
            "weight1": r[6],
            "weight1_time": r[7],
            "weight2": r[8],
            "weight2_time": r[9],
            "net_weight": r[10],
            "created_by": r[11],
        }
        for r in rows
    ])



@app.route('/register-user', methods=['POST'])
def register_user():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    role = data.get('role')

    if not username or not password or role not in ['admin', 'superadmin']:
        return jsonify({"success": False, "message": "Data tidak lengkap atau role tidak valid."}), 400

    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()

        cursor.execute("SELECT id FROM users WHERE username = ?", (username,))
        if cursor.fetchone():
            conn.close()
            return jsonify({"success": False, "message": "Username sudah terdaftar."}), 409

        cursor.execute(
            "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
            (username, password, role)
        )
        conn.commit()
        conn.close()

        return jsonify({"success": True, "message": "User berhasil ditambahkan."}), 201

    except Exception as e:
        print(f"[ERROR REGISTER USER] {e}")
        return jsonify({"success": False, "message": "Terjadi kesalahan di server."}), 500

@app.route('/login', methods=['POST'])
def login_user():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')

    if not username or not password:
        return jsonify({"success": False, "message": "Username dan password wajib diisi."}), 400

    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        cursor.execute("SELECT id, username, password, role FROM users WHERE username = ?", (username,))
        user = cursor.fetchone()
        conn.close()

        if user and user[2] == password:  # plaintext check
            return jsonify({
                "success": True,
                "user": {
                    "id": user[0],
                    "username": user[1],
                    "role": user[3]
                }
            }), 200
        else:
            return jsonify({"success": False, "message": "Username atau password salah."}), 401

    except Exception as e:
        print(f"[ERROR LOGIN USER] {e}")
        return jsonify({"success": False, "message": "Terjadi kesalahan di server."}), 500
    
@app.route('/get_weighing_by_id/<int:id>')
def get_weighing_by_id(id):
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT w.id, v.plate, c.name, gd.name, dr.name,
               w.weight1, w.weight2, w.net_weight, w.timestamp
        FROM weighings w
        JOIN vehicles v ON w.vehicle_id = v.id
        LEFT JOIN companies c ON v.company_id = c.id
        LEFT JOIN drivers dr ON w.driver_id = dr.id      
        LEFT JOIN goods gd ON w.goods_id = gd.id         
        WHERE w.id = ?
    """, (id,))
    row = cursor.fetchone()
    conn.close()

    if row:
        return jsonify({
            "id": row[0],
            "plate": row[1],
            "company": row[2],
            "goods": row[3],
            "driver": row[4],
            "weight1": row[5],
            "weight2": row[6],
            "net_weight": row[7],
            "timestamp": row[8],
        })
    else:
        return jsonify({"success": False, "message": "Data tidak ditemukan"}), 404



@app.route('/update_weighing_driver_goods/<int:id>', methods=['PUT'])
def update_weighing_driver_goods(id):
    data = request.get_json()
    new_driver_name = data.get("driver")
    new_goods_name = data.get("goods")
    new_goods_manual_name = data.get("new_goods_name")
    new_goods_manual_serial = data.get("new_goods_serial")

    if not new_driver_name:
        return jsonify({"success": False, "message": "Nama supir wajib diisi"}), 400

    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()

    try:
        cursor.execute("SELECT vehicle_id, driver_id, goods_id FROM weighings WHERE id = ?", (id,))
        result = cursor.fetchone()
        if not result:
            return jsonify({"success": False, "message": "Record tidak ditemukan"}), 404
        vehicle_id, old_driver_id, old_goods_id = result

        # ✅ Driver
        cursor.execute("SELECT id FROM drivers WHERE name = ?", (new_driver_name,))
        driver = cursor.fetchone()
        new_driver_id = driver[0] if driver else cursor.execute(
            "INSERT INTO drivers (name) VALUES (?)", (new_driver_name,)
        ) or cursor.lastrowid

        # ✅ Goods (pilihan dropdown atau barang baru)
        if new_goods_manual_name and new_goods_manual_serial:
            cursor.execute("INSERT INTO goods (name, serial) VALUES (?, ?)", (new_goods_manual_name, new_goods_manual_serial))
            new_goods_id = cursor.lastrowid
        else:
            cursor.execute("SELECT id FROM goods WHERE name = ?", (new_goods_name,))
            goods = cursor.fetchone()
            new_goods_id = goods[0] if goods else None

        if not new_goods_id:
            return jsonify({"success": False, "message": "Barang tidak ditemukan atau belum diisi"}), 400

        # ✅ Update weighings yang ikut kendaraan ini + driver + goods lama
        cursor.execute("""
            UPDATE weighings
            SET driver_id = ?, goods_id = ?
            WHERE vehicle_id = ? AND driver_id = ? AND goods_id = ?
        """, (old_driver_id, old_goods_id, vehicle_id, old_driver_id, old_goods_id))

        # ✅ Update record yang diedit
        cursor.execute("""
            UPDATE weighings
            SET driver_id = ?, goods_id = ?
            WHERE id = ?
        """, (new_driver_id, new_goods_id, id))

        # ✅ Update vehicles
        cursor.execute("""
            UPDATE vehicles
            SET driver_id = ?, goods_id = ?
            WHERE id = ?
        """, (new_driver_id, new_goods_id, vehicle_id))

        conn.commit()
        return jsonify({"success": True, "message": "Data berhasil diupdate"})

    except Exception as e:
        print(f"[ERROR UPDATE DRIVER/GOODS] {e}")
        return jsonify({"success": False, "message": "Terjadi error saat update."}), 500

    finally:
        conn.close()


@app.route('/company-profile', methods=['GET'])
def get_company_profile():
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute('SELECT name, address_line1 FROM company_profile LIMIT 1')  # ✅ hanya ambil yang perlu
    row = cursor.fetchone()
    conn.close()

    if row:
        return jsonify({
            "name": row[0],
            "address_line1": row[1]
        })
    else:
        return jsonify({
            "name": "",
            "address_line1": ""
        })


@app.route('/get_company/<plate>')
def get_company_by_plate(plate):
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT c.name
        FROM vehicles v
        JOIN companies c ON v.company_id = c.id
        WHERE v.plate = ?
    """, (plate,))
    row = cursor.fetchone()
    conn.close()

    if row:
        return jsonify({"company": row[0]})
    else:
        return jsonify({"company": "-"}), 404


@app.route('/company-profile', methods=['POST'])
def update_company_profile():
    data = request.get_json()
    name = data.get('name')
    address1 = data.get('address_line1')

    if not name:
        return jsonify({"success": False, "message": "Nama perusahaan wajib diisi."}), 400

    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()

    cursor.execute('SELECT id FROM company_profile LIMIT 1')
    row = cursor.fetchone()
    if row:
        cursor.execute('''
            UPDATE company_profile 
            SET name = ?, address_line1 = ?
            WHERE id = ?
        ''', (name, address1, row[0]))
    else:
        cursor.execute('''
            INSERT INTO company_profile (name, address_line1)
            VALUES (?, ?)
        ''', (name, address1))

    conn.commit()
    conn.close()

    return jsonify({"success": True, "message": "Profil perusahaan berhasil disimpan."})


@app.route('/generate_ticket_data/<int:weighing_id>')
def generate_ticket_data(weighing_id):
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()

    # ✅ Ambil data company profile
    cursor.execute("SELECT name, address_line1 FROM company_profile LIMIT 1")
    company_profile = cursor.fetchone()
    our_company = company_profile[0] if company_profile else "-"
    our_address = company_profile[1] if company_profile else "-"

    # ✅ Ambil data weighing + relasi + printing_id
    cursor.execute("""
        SELECT 
            w.id, w.vehicle_id, w.weight1, w.weight2, w.net_weight, 
            w.weight1_time, w.weight2_time, v.plate, 
            c.name, v.driver, g.serial, g.name,
            w.printing_id
        FROM weighings w
        JOIN vehicles v ON w.vehicle_id = v.id
        LEFT JOIN companies c ON v.company_id = c.id
        LEFT JOIN goods g ON v.goods_id = g.id
        WHERE w.id = ?
    """, (weighing_id,))
    row = cursor.fetchone()

    if not row:
        conn.close()
        return jsonify({"success": False, "message": "Data weighing tidak ditemukan"}), 404

    # ✅ Generate ticket number dari printing_id (ex: 20240618-001)
    printing_id = row[12] or 0
    ticket_number = datetime.now().strftime("%Y%m%d") + f"{printing_id:03}"

    conn.close()

    return jsonify({
        "ourCompany": our_company,
        "ourAddress": our_address,
        "ticketNumber": ticket_number,
        "plate": row[7],
        "company": row[8],
        "driver": row[9],
        "goods": f"{row[10]} - {row[11]}" if row[10] or row[11] else "-",
        "weight1": int(row[2]) if row[2] else 0,
        "weight2": int(row[3]) if row[3] else 0,
        "netto": int(row[4]) if row[4] else 0,
        "date1": row[5] or "-",
        "date2": row[6] or "-"
    })

@app.route("/get-users")
def get_users():
    try:
        with sqlite3.connect(DATABASE) as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT username, role FROM users ORDER BY id ASC")
            rows = cursor.fetchall()
            users = [{"username": r[0], "role": r[1]} for r in rows]
        return jsonify(users)
    except Exception as e:
        print("[ERROR] Get users:", e)
        return jsonify([])

# --- RUN SERVER
if __name__ == '__main__':
    init_db()
    print("========================================")
    print("✅ ANPR Backend Server is running...")
    print("🌐 Access via http://127.0.0.1:8000/")
    print("========================================")
    app.run(host='0.0.0.0', port=8000, debug=True)
