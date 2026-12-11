"use client";

import React, { useState, useEffect, useRef } from "react";
import { FileText, Search, Plus } from "lucide-react";

import Sidebar2 from "@/components/Sidebar";
import Header from "@/components/Header";
import PageHeader from "@/components/PageHeader";
import DataTable from "@/components/DataTable";
import AddClassForm from "@/components/AddClassForm";
import ModalWrapper from "@/components/ModalWrapper";

import { ElectionsFormSchema } from "@/Data/Data";

import {
  fetchAdminElections,
  createElection,
  API_BASE_URL,
} from "@/utils/api";

import "../../css/Pages.css";


const Elections = () => {

  const [electionsList, setElectionsList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [exporting, setExporting] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");

  const [selectedStatusFilter, setSelectedStatusFilter] =
    useState("All");


  // =====================================================
  // LOAD ADMIN ELECTIONS
  // =====================================================

  useEffect(() => {
    loadElections();
  }, []);


  const loadElections = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const result = await fetchAdminElections();
      const data = Array.isArray(result) ? result : result?.data;
      if (!Array.isArray(data)) throw new Error("Invalid elections response.");
      setElectionsList(data);
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const getValue = (data, ...keys) => {
    const normalize = (key) => String(key).toLowerCase().replace(/[^a-z0-9]/g, "");
    for (const key of keys) {
      const entry = Object.entries(data || {}).find(([name, value]) =>
        normalize(name) === normalize(key) && value != null && String(value).trim() !== ""
      );
      if (entry) return String(entry[1]).trim();
    }
    return "";
  };

  const readDateTime = (data, side) => {
    const time = getValue(data, `${side}Time`, `${side} Date Time`, `${side} Date and Time`, `${side}DateTime`);
    const date = getValue(data, `${side}Date`, `${side} Date`);
    // Separate date/time controls, or a single datetime value.
    const raw = /^\d{2}:\d{2}(:\d{2})?$/.test(time) && date ? `${date}T${time}` : time;
    if (!raw || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(raw)) {
      throw new Error(`Please enter both the ${side} date and time.`);
    }
    const parsed = new Date(raw);
    if (!Number.isFinite(parsed.getTime())) throw new Error(`Invalid ${side} date/time.`);
    return parsed;
  };

  const handleAddElection = async (formData) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const start = readDateTime(formData, "Start");
      const end = readDateTime(formData, "End");
      if (end <= start) throw new Error("End time must be after start time.");
      const payload = {
        electionId: getValue(formData, "Election ID") || `ELEC-${crypto.randomUUID()}`,
        title: getValue(formData, "title", "Election Title"),
        type: getValue(formData, "type", "Election Type"),
        voteType: getValue(formData, "Vote Type"),
        status: getValue(formData, "Status") || "Upcoming",
        resultVisibility: getValue(formData, "Result Visibility") || "Public",
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      };
      if (!payload.title || !payload.type || !payload.voteType) {
        throw new Error("Election title, type and vote type are required.");
      }
      const result = await createElection(payload);
      if (!result?.success) throw new Error(result?.error || "Unable to create election.");
      setIsModalOpen(false);
      await loadElections();
      alert("Election created successfully!");
    } catch (error) {
      alert("Error saving election: " + error.message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleViewPdf = async (id) => {
    if (exporting || !id) return;
    setExporting(id);
    try {
      const token = localStorage.getItem("authToken");
      if (!token) throw new Error("Please login again.");
      const response = await fetch(`${API_BASE_URL}/elections/${encodeURIComponent(id)}/pdf`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/pdf" },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`PDF export failed (${response.status}).`);
      if (!(response.headers.get("content-type") || "").includes("application/pdf")) throw new Error("Server did not return a PDF.");
      const blob = await response.blob();
      if (await blob.slice(0, 5).text() !== "%PDF-") throw new Error("Invalid PDF file.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Election-${id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (error) {
      alert("Error exporting election: " + error.message);
    } finally {
      setExporting(null);
    }
  };

  // =====================================================
  // SEARCH + FILTER
  // =====================================================

  const filteredElections =
    electionsList.filter((item) => {

      const query =
        searchQuery.toLowerCase();


      const matchesSearch =
        !query ||

        (item.title || item.electionTitle)
          ?.toLowerCase()
          .includes(query) ||

        item.electionId
          ?.toLowerCase()
          .includes(query) ||

        (item.type || item.electionType)
          ?.toLowerCase()
          .includes(query);


      const matchesStatus =
        selectedStatusFilter === "All" ||

        item.status
          ?.toLowerCase()
          ===
        selectedStatusFilter.toLowerCase();


      return (
        matchesSearch &&
        matchesStatus
      );
    });


  return (

    <div className="campus-layout">

      <Sidebar2 />


      <div className="main-content">

        <Header />


        <div className="page-container">


          {/* ================= HEADER ================= */}

          <div
             style={{
               display: "flex",
               alignItems: "center",
               width: "100%",
               marginBottom: "16px",
               gap: "20px",
             }}
           >
             <div style={{ flex: 1, minWidth: 0 }}>
               <PageHeader title="Election Management" />
             </div>
           
             <button type="button" className="btn-add-staff" onClick={() => setIsModalOpen(true)} disabled={saving}>
               <Plus size={18} />
              Create Election
             </button>
             </div>


          {/* ================= INFO ================= */}

          <div className="donation-info-box">

            Admin panel: Manage all elections created
            by Admin and Committee. Admin-created
            elections are automatically marked as
            <strong> admin </strong> by the backend.

          </div>


          {/* ================= FILTERS ================= */}

          <div className="filters-row">

            <div
              className="search-box"
              style={{
                position: "relative",
              }}
            >

              <Search
                size={18}
                style={{
                  position: "absolute",
                  left: "14px",
                  top: "12px",
                  color: "#555",
                }}
              />


              <input
                type="text"
                placeholder="Search Election ID, Title or Type..."
                value={searchQuery}
                onChange={(e) =>
                  setSearchQuery(
                    e.target.value
                  )
                }
                style={{
                  paddingLeft: "40px",
                }}
              />

            </div>


            <select
              className="filter-select"
              value={selectedStatusFilter}
              onChange={(e) =>
                setSelectedStatusFilter(
                  e.target.value
                )
              }
            >

              <option value="All">
                All Statuses
              </option>

              <option value="Upcoming">
                Upcoming
              </option>

              <option value="Active">
                Active
              </option>

              <option value="Completed">
                Completed
              </option>

            </select>

          </div>


          {/* ================= TABLE ================= */}

          {loadError && <div role="alert">Unable to load elections: {loadError} <button type="button" onClick={loadElections}>Retry</button></div>}
          <DataTable
            headers={[
              "#",
              "Election ID",
              "Election Title",
              "Election Type",
              "Vote Type",
              "Status",
              "Result Visibility",
              "Source",
              "Action",
            ]}
          >

            {loading ? (

              <tr>

                <td
                  colSpan="9"
                  style={{
                    textAlign: "center",
                    padding: "20px",
                  }}
                >
                  Loading database records...
                </td>

              </tr>

            ) : filteredElections.length === 0 ? (

              <tr>

                <td
                  colSpan="9"
                  style={{
                    textAlign: "center",
                    padding: "20px",
                  }}
                >
                  {loadError ? "Unable to load election records." : "No election records found."}
                </td>

              </tr>

            ) : (

              filteredElections.map(
                (item, index) => (

                  <tr
                    key={
                      item._id ||
                      index
                    }
                  >

                    <td>
                      {index + 1}
                    </td>


                    <td>
                      <strong>
                        {item.electionId}
                      </strong>
                    </td>


                    <td>
                      {item.title || item.electionTitle || "—"}
                    </td>


                    <td>
                      {item.type || item.electionType || "—"}
                    </td>


                    <td>
                      {item.voteType}
                    </td>


                    <td>

                      <span
                        style={{
                          padding:
                            "4px 10px",
                          borderRadius:
                            "20px",

                          background:
                            item.status ===
                            "Active"

                              ? "#dcfce7"

                              : item.status ===
                                "Upcoming"

                              ? "#dbeafe"

                              : "#f3f4f6",

                          color:
                            item.status ===
                            "Active"

                              ? "#166534"

                              : item.status ===
                                "Upcoming"

                              ? "#1d4ed8"

                              : "#374151",

                          fontSize:
                            "12px",

                          fontWeight:
                            "600",
                        }}
                      >

                        {item.status}

                      </span>

                    </td>


                    <td>
                      {item.resultVisibility}
                    </td>


                    {/* SOURCE */}

                    <td>

                      <span
                        style={{
                          padding:
                            "4px 10px",
                          borderRadius:
                            "20px",

                          background:
                            item.source ===
                            "committee"
                              ? "#fef3c7"
                              : "#e0e7ff",

                          color:
                            item.source ===
                            "committee"
                              ? "#92400e"
                              : "#3730a3",

                          fontSize:
                            "12px",

                          fontWeight:
                            "600",
                        }}
                      >

                        {item.source ===
                        "committee"
                          ? "Committee"
                          : "Admin"}

                      </span>

                    </td>


                    {/* ACTION */}

                    <td>

                      <button
                        type="button"
                        disabled={Boolean(exporting)}
                        onClick={() =>
                          handleViewPdf(
                            item._id
                          )
                        }

                        style={{
                          display:
                            "inline-flex",
                          alignItems:
                            "center",
                          gap: "6px",
                          background:
                            "#f3f4f6",
                          border:
                            "1px solid #d1d5db",
                          padding:
                            "6px 12px",
                          borderRadius:
                            "6px",
                          cursor:
                            "pointer",
                          color:
                            "#dc2626",
                          fontWeight:
                            "600",
                        }}
                      >

                        <FileText
                          size={14}
                        />

                        {exporting === item._id ? "Exporting..." : "View"}

                      </button>

                    </td>

                  </tr>
                )
              )

            )}

          </DataTable>

        </div>

      </div>


      {/* ================= MODAL ================= */}

      <ModalWrapper
        isOpen={
          isModalOpen
        }
        onClose={() =>
          !savingRef.current && setIsModalOpen(false)
        }
        title="Create New Election"
      >

        {saving && <div role="status">Saving election...</div>}
        <AddClassForm
          fields={
            ElectionsFormSchema
          }
          onSubmit={
            handleAddElection
          }
        />

      </ModalWrapper>

    </div>
  );
};


export default Elections;