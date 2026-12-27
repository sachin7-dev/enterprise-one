package com.enterpriseone.erp.project.repository;

import com.enterpriseone.erp.project.entity.Project;
import com.enterpriseone.erp.project.entity.ProjectStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface ProjectRepository extends JpaRepository<Project, Long>, JpaSpecificationExecutor<Project> {

    Optional<Project> findByProjectCode(String projectCode);

    Optional<Project> findTopByProjectCodeStartingWithOrderByProjectCodeDesc(String prefix);

    long countByStatus(ProjectStatus status);

    Page<Project> findByStatusOrderByDeadlineAsc(ProjectStatus status, Pageable pageable);

    List<Project> findByStatusInAndDeadlineBetween(List<ProjectStatus> statuses, LocalDate start, LocalDate end);

    @Query("SELECT p.status, COUNT(p) FROM Project p GROUP BY p.status")
    List<Object[]> countProjectsByStatus();
}
