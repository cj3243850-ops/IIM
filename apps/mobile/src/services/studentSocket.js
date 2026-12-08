import { mockStudentData } from '../data/mockStudent';

class StudentSocketService {
  constructor() {
    this.ws = null;
    this.subscribers = new Set();
    this.reconnectInterval = 4000;
  }

  // Subscribe components (jaise Dashboard) to live data updates
  subscribe(callback) {
    this.subscribers.add(callback);
    // Initial emit
    callback(mockStudentData);
    return () => this.subscribers.delete(callback);
  }

  notify(newData) {
    this.subscribers.forEach((cb) => cb(newData));
  }

  connect(studentRoll = "25CS02", host = "127.0.0.1:8000") {
    const wsUrl = `ws://${host}/api/v1/ws/student/${studentRoll}`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log(`[WebSocket] Connected to Campus Backend for ${studentRoll}`);
      };

      this.ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);

          // Type 1: Attendance punched by faculty in real-time
          if (payload.event === "ATTENDANCE_MARKED" || payload.event === "ATTENDANCE_UPDATED") {
            const data = payload.data;
            mockStudentData.attendance.overallPercentage = data.overall_percentage;
            mockStudentData.attendance.attendedClasses = data.attended_classes;
            mockStudentData.attendance.totalClasses = data.total_classes;
            mockStudentData.attendance.status = data.is_short_attendance ? "Shortage" : "Safe";

            if (data.subject_wise) {
              mockStudentData.attendance.subject_wise = data.subject_wise;
            }

            this.notify({ ...mockStudentData });
          }

          // Type 2: Announcement broadcast
          if (payload.event === "NEW_ANNOUNCEMENT") {
            mockStudentData.notices.unshift(payload.data);
            this.notify({ ...mockStudentData });
          }
        } catch (err) {
          console.error("[WebSocket] Parse error:", err);
        }
      };

      this.ws.onclose = () => {
        console.log("[WebSocket] Disconnected. Reconnecting...");
        setTimeout(() => this.connect(studentRoll, host), this.reconnectInterval);
      };

      this.ws.onerror = (err) => {
        console.warn("[WebSocket] Connection notice:", err.message || "Offline fallback active");
      };
    } catch (e) {
      console.warn("[WebSocket] Setup fallback to mock data:", e.message);
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

export const studentSocket = new StudentSocketService();