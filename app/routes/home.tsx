import type { Route } from "./+types/home";
import Navbar from "../../components/Navbar";
import { ArrowRight, ArrowUpRight, Clock, Layers, Trash2 } from "lucide-react";
import Button from "../../components/ui/Button";
import Upload from "../../components/Upload";
import { useNavigate, useOutletContext } from "react-router";
import { useEffect, useRef, useState } from "react";
import {
  createProject,
  deleteProject,
  getProjects,
} from "../../lib/puter.action";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Roomalize" },
    {
      name: "description",
      content:
        "Roomalize transforms floor plans into AI-powered 3D room visualizations.",
    },
  ];
}

export default function Home() {
  const navigate = useNavigate();
  const { userName, userId } = useOutletContext<AuthContext>();
  const [projects, setProjects] = useState<DesignItem[]>([]);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(
    null,
  );
  const isCreatingProjectRef = useRef(false);

  const handleUploadComplete = async (base64Image: string) => {
    try {
      if (isCreatingProjectRef.current) return false;
      isCreatingProjectRef.current = true;
      const newId = Date.now().toString();
      const name = `Residence ${newId}`;

      const newItem = {
        id: newId,
        name,
        sourceImage: base64Image,
        renderedImage: undefined,
        timestamp: Date.now(),
      };

      const saved = await createProject({
        item: newItem,
        visibility: "private",
      });

      if (!saved) {
        console.error("Failed to create project");
        return false;
      }

      setProjects((prev) => [saved, ...prev]);

      navigate(`/visualizer/${newId}`, {
        state: {
          initialImage: saved.sourceImage,
          initialRendered: saved.renderedImage || null,
          name,
        },
      });

      return true;
    } finally {
      isCreatingProjectRef.current = false;
    }
  };

  useEffect(() => {
    const fetchProjects = async () => {
      const items = await getProjects();

      setProjects(items);
    };

    fetchProjects();
  }, []);

  const handleDeleteProject = async (event: React.MouseEvent, id: string) => {
    event.stopPropagation();

    if (deletingProjectId) return;

    setDeletingProjectId(id);

    try {
      const deleted = await deleteProject({ id });

      if (!deleted) {
        console.error("Failed to delete project");
        return;
      }

      setProjects((prev) => prev.filter((project) => project.id !== id));
    } finally {
      setDeletingProjectId(null);
    }
  };

  return (
    <div className="home">
      <Navbar />

      <section className="hero">
        <div className="announce">
          <div className="dot">
            <div className="pulse"></div>
          </div>

          <p>Introducing Roomalize 2.0</p>
        </div>

        <h1>Turn 2D Floor Plans into Furnished 3D Spaces</h1>

        <p className="subtitle">
          Are you a renter, buyer, or designer? Transform blank 2D floor plans
          into realistic, furnished 3D layouts with Roomalize. Instantly
          visualize how a space looks, feels, and functions before making a
          decision.
        </p>

        <div className="actions">
          <a href="#upload" className="cta">
            Start Building <ArrowRight className="icon" />
          </a>

          <Button variant="outline" size="lg" className="demo">
            Watch Demo
          </Button>
        </div>

        <div id="upload" className="upload-shell">
          <div className="grid-overlay" />

          <div className="upload-card">
            <div className="upload-head">
              <div className="upload-icon">
                <Layers className="icon" />
              </div>

              <h3>Upload your floor plan</h3>
              <p>Supports JPG, PNG, formats up to 10MB</p>
            </div>

            <Upload onComplete={handleUploadComplete} />
          </div>
        </div>
      </section>

      <section className="projects">
        <div className="section-inner">
          <div className="section-head">
            <div className="copy">
              <h2>Projects</h2>
              <p>
                Your latest work and shared community projects, all in one
                place.
              </p>
            </div>
          </div>

          <div className="projects-grid">
            {projects.map(
              ({
                id,
                name,
                renderedImage,
                sourceImage,
                timestamp,
                ownerId,
                sharedBy,
              }) => {
                const displayUser =
                  sharedBy ||
                  (ownerId && ownerId === userId ? userName : null) ||
                  userName ||
                  "User";

                return (
                  <div
                    key={id}
                    className="project-card group"
                    onClick={() => navigate(`/visualizer/${id}`)}
                  >
                    <div className="preview">
                      <img src={renderedImage || sourceImage} alt="Project" />

                      <div className="badge">
                        <span>Community</span>
                      </div>
                    </div>

                    <div className="card-body">
                      <div>
                        <h3>{name}</h3>

                        <div className="meta">
                          <Clock size={12} />
                          <span>
                            {new Date(timestamp).toLocaleDateString()}
                          </span>
                          <span>{`By ${displayUser}`}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="w-10 h-10 rounded-full bg-zinc-50 border border-zinc-200 flex items-center justify-center text-zinc-400 hover:bg-red-500 hover:text-white hover:border-red-500 transition-all duration-300"
                          aria-label="Delete project"
                          title="Delete project"
                          onClick={(event) => handleDeleteProject(event, id)}
                          disabled={deletingProjectId === id}
                        >
                          <Trash2 size={16} />
                        </button>

                        <div className="arrow">
                          <ArrowUpRight size={18} />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              },
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
