import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path


# ========================================
# CONFIGURATION
# ========================================

BASE_URL = "http://127.0.0.1:8000"
BACKEND_DIR = Path(__file__).resolve().parents[1]

server_process = None
results = []


# ========================================
# HTTP REQUEST
# ========================================

def request_api(endpoint):
    url = f"{BASE_URL}{endpoint}"

    try:
        request = urllib.request.Request(
            url,
            headers={"Accept": "application/json"}
        )

        with urllib.request.urlopen(request, timeout=5) as response:
            body = response.read().decode("utf-8")

            try:
                data = json.loads(body)
            except json.JSONDecodeError:
                data = body

            return response.status, data

    except urllib.error.HTTPError as error:
        return error.code, error.read().decode("utf-8")

    except Exception as error:
        return None, str(error)


# ========================================
# SERVER STARTUP
# ========================================

def start_server_if_needed():
    global server_process

    status, _ = request_api("/openapi.json")

    if status == 200:
        print("後端已經在執行，不需要重新啟動。")
        return True

    print("正在嘗試啟動後端...")

    server_process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8000"
        ],
        cwd=BACKEND_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL
    )

    for _ in range(20):
        time.sleep(1)

        status, _ = request_api("/openapi.json")

        if status == 200:
            print("後端啟動成功！")
            return True

        if server_process.poll() is not None:
            break

    print("後端啟動失敗，請檢查啟動錯誤。")
    return False


# ========================================
# TEST FUNCTION
# ========================================

def run_test(name, endpoint, expected_status=200):
    status, data = request_api(endpoint)

    passed = status == expected_status

    results.append((name, passed, status))

    if passed:
        print(f"[PASS] {name}")
    else:
        print(f"[FAIL] {name} - HTTP {status}")
        if data is not None:
            print(f"       {str(data)[:200]}")


# ========================================
# SYSTEM TESTS
# ========================================

def run_system_tests():
    print("\n========================================")
    print("       EmotiEcho System Check")
    print("========================================\n")

    # Health checks
    run_test(
        "Backend Health",
        "/health"
    )

    run_test(
        "Database Connection",
        "/health/database"
    )

    # API documentation
    run_test(
        "OpenAPI Documentation",
        "/openapi.json"
    )

    # Main APIs
    run_test(
        "Emotion API",
        "/emotions/"
    )

    run_test(
        "Daily Events API",
        "/daily-events/"
    )

    run_test(
        "Daytime Reviews API",
        "/daytime-reviews/"
    )

    run_test(
        "Dreams API",
        "/dreams/"
    )

    run_test(
        "Sleep Records API",
        "/sleep-records/"
    )

    # Daily statistics
    today = date.today().isoformat()

    run_test(
        "Daily Statistics API",
        f"/statistics/charts/daily?target_date={today}"
    )


# ========================================
# RESULTS
# ========================================

def show_results():
    passed = sum(1 for _, success, _ in results if success)
    failed = len(results) - passed

    print("\n========================================")
    print("              Test Results")
    print("========================================")

    print(f"Total:  {len(results)}")
    print(f"Passed: {passed}")
    print(f"Failed: {failed}")

    print("----------------------------------------")

    if failed == 0:
        print("All system checks passed!")
    else:
        print("Some checks failed. Please review the errors above.")

    print("========================================\n")


# ========================================
# MAIN
# ========================================

def main():
    try:
        if not start_server_if_needed():
            return

        run_system_tests()
        show_results()

    finally:
        if server_process is not None:
            print("正在關閉本程式啟動的測試伺服器...")
            server_process.terminate()

            try:
                server_process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server_process.kill()

            print("測試伺服器已關閉。")


if __name__ == "__main__":
    main()
