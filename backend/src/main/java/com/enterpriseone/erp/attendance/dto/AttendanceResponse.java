package com.enterpriseone.erp.attendance.dto;

import com.enterpriseone.erp.attendance.entity.Attendance;
import com.enterpriseone.erp.attendance.entity.AttendanceStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record AttendanceResponse(
        Long id,
        Long employeeId,
        String employeeCode,
        String employeeName,
        LocalDate workDate,
        Instant checkInTime,
        Instant checkOutTime,
        BigDecimal workedHours,
        AttendanceStatus status,
        String notes
) {
    public static AttendanceResponse from(Attendance a) {
        return new AttendanceResponse(
                a.getId(),
                a.getEmployee().getId(),
                a.getEmployee().getEmployeeCode(),
                a.getEmployee().getFirstName() + " " + a.getEmployee().getLastName(),
                a.getWorkDate(),
                a.getCheckInTime(),
                a.getCheckOutTime(),
                a.getWorkedHours(),
                a.getStatus(),
                a.getNotes()
        );
    }
}
