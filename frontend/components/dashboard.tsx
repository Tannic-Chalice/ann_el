// components/dashboard.tsx

import { useState, useEffect } from 'react' // Cleaned up imports
import axios from 'axios'
import dynamic from 'next/dynamic'
import React from 'react' // Make sure React is imported

// --- vvv THIS IS THE FIX vvv ---
// We add ': any' to tell TypeScript to stop checking props
const ForceGraph2D: any = dynamic(
  // @ts-ignore
  () => import('react-force-graph-2d'),
  { ssr: false } // This is the magic part
)
// --- ^^^ END OF FIX ^^^ ---


const BACKEND_URL = 'http://localhost:8000'

// --- Interfaces (All unchanged) ---
interface DatasetStats {
  nodes: number
  transactions: number
  fraudulent_nodes: number
}
interface ConfusionMatrix {
  tp: number
  fp: number
  tn: number
  fn: number
}
interface ModelMetrics {
  precision: number
  recall: number
  auc: number
  f1_score: number;
  accuracy: number;
  fraud_ring_count: number
  confusion_matrix: ConfusionMatrix;
}
interface Dataset {
  nodes: any[]
  transactions: any[]
}
interface GraphNode {
  id: number;
  is_fraud_actual: number;
  is_fraud_predicted: number;
  is_in_ring: boolean;
  features: Record<string, number>;
}
interface GraphLink {
  source: number;
  target: number;
  amount: number;
  is_fraud: number;
}
interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}


// --- Data Table Sub-component (Unchanged) ---
const DataTable = ({ title, data }: { title: string; data: any[] }) => {
    if (data.length === 0) {
      return (
        <div className="modal-table-container">
          <h3>{title}</h3>
          <p>No data</p>
        </div>
      )
    }
  
    const headers = Object.keys(data[0])
  
    return (
      <div className="modal-table-container">
        <h3>{title}</h3>
        <table className="modal-table">
          <thead>
            <tr>
              {headers.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, index) => (
              <tr key={index}>
                {headers.map((header) => (
                  <td key={`${index}-${header}`}>{String(row[header])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
};

// --- Modal Sub-component (Unchanged) ---
const DatasetModal = ({
  dataset,
  onClose,
}: {
  dataset: Dataset
  onClose: () => void
}) => {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Generated Dataset</h2>
            <button onClick={onClose}>Close</button>
          </div>
          <div className="modal-body">
            <DataTable title="Nodes" data={dataset.nodes} />
            <DataTable title="Transactions" data={dataset.transactions} />
          </div>
        </div>
      </div>
    )
};

// --- GRAPH MODAL (Unchanged, but will now work) ---
const GraphModal = ({ onClose }: { onClose: () => void }) => {
  const [graphData, setGraphData] = useState<GraphData | null>(null)
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Fetch graph data on mount
  useEffect(() => {
    axios.get<GraphData>(`${BACKEND_URL}/get_graph_data`)
      .then(res => setGraphData(res.data))
      .catch(err => {
        console.error(err)
        setError(err.response?.data?.detail || "Failed to load graph data.")
      })
  }, [])

  // Custom node drawing
  const drawNode = (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
    const label = node.id
    const fontSize = 12 / globalScale
    ctx.font = `${fontSize}px Sans-Serif`
    
    // --- COLOR LOGIC ---
    let color = '#00ff00' // Green (Safe)
    if (node.is_fraud_predicted === 1) {
      color = '#ff0000' // Red (Fraud)
    }
    
    // --- DRAW CIRCLE ---
    ctx.beginPath()
    ctx.arc(node.x, node.y, 5 / globalScale, 0, 2 * Math.PI, false)
    ctx.fillStyle = color
    ctx.fill()

    // --- DRAW RING ---
    if (node.is_in_ring) {
      ctx.beginPath()
      ctx.arc(node.x, node.y, 8 / globalScale, 0, 2 * Math.PI, false)
      ctx.strokeStyle = '#ff9900' // Orange
      ctx.lineWidth = 2 / globalScale
      ctx.stroke()
    }

    // --- DRAW LABEL ---
    if (selectedNode && node.id === selectedNode.id) {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = 'white'
        ctx.fillText(label, node.x, node.y + 10 / globalScale)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="graph-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="graph-modal-header">
          <h2>Graph Visualization</h2>
          <button onClick={onClose}>Close</button>
        </div>
        <div className="graph-modal-body">
          <div className="graph-container">
            {error && <div className='error'>{error}</div>}
            {graphData ? (
              <ForceGraph2D
                graphData={graphData}
                nodeLabel="id"
                nodeCanvasObject={drawNode}
                onNodeClick={(node: any) => setSelectedNode(node as GraphNode)}
                linkDirectionalParticles={1}
                linkDirectionalParticleWidth={1.5}
                linkWidth={0.5}
                linkColor={() => 'rgba(255,255,255,0.2)'}
              />
            ) : (
              <p>Loading graph...</p>
            )}
          </div>
          <div className="graph-info-sidebar">
            {selectedNode ? (
              <>
                <h3>Node {selectedNode.id}</h3>
                <ul>
                  <li><span>Predicted:</span> {selectedNode.is_fraud_predicted === 1 ? 'Fraud (Red)' : 'Safe (Green)'}</li>
                  <li><span>Actual:</span> {selectedNode.is_fraud_actual === 1 ? 'Fraud' : 'Safe'}</li>
                  <li><span>In Ring:</span> {selectedNode.is_in_ring ? 'Yes (Orange Circle)' : 'No'}</li>
                </ul>
                <h3>Features:</h3>
                <ul>
                  {Object.entries(selectedNode.features).map(([key, value]) => (
                    <li key={key}><span>{key}:</span> {Number(value).toFixed(4)}</li>
                  ))}
                </ul>
              </>
            ) : (
              <h3>Click a Node</h3>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// --- Main Dashboard Component (Unchanged) ---
export default function Dashboard() {
  // --- State ---
  const [datasetStats, setDatasetStats] = useState<DatasetStats | null>(null)
  const [modelMetrics, setModelMetrics] = useState<ModelMetrics | null>(null)
  const [dataset, setDataset] = useState<Dataset | null>(null)

  const [isLoadingData, setIsLoadingData] = useState(false)
  const [isLoadingModel, setIsLoadingModel] = useState(false)
  const [isLoadingViewData, setIsLoadingViewData] = useState(false)
  
  const [error, setError] = useState<string | null>(null)
  const [showToast, setShowToast] =  useState(false)
  const [showDatasetModal, setShowDatasetModal] = useState(false)
  const [showGraphModal, setShowGraphModal] = useState(false)

  // --- Effects ---
  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => {
        setShowToast(false)
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [showToast])

  // --- Handlers ---
  const handleGenerateData = async () => {
    setIsLoadingData(true)
    setModelMetrics(null)
    setDataset(null)
    setError(null)
    try {
      const res = await axios.post<DatasetStats>(`${BACKEND_URL}/generate_dataset`)
      setDatasetStats(res.data)
      setShowToast(true) 
    } catch (err) {
      console.error(err)
      setError('Failed to generate dataset. Is the backend running?')
    } finally {
      setIsLoadingData(false)
    }
  }

  const handleTrainModel = async () => {
    if (!datasetStats) {
      setError('Please generate a dataset first.')
      return
    }
    setIsLoadingModel(true)
    setError(null)
    try {
      const res = await axios.post<ModelMetrics>(`${BACKEND_URL}/train_gnn`)
      setModelMetrics(res.data)
    } catch (err: any) {
      console.error(err)
      setError(err.response?.data?.detail || 'Failed to train model.')
    } finally {
      setIsLoadingModel(false)
    }
  }

  const handleViewData = async () => {
    setIsLoadingViewData(true)
    setError(null)
    try {
      const res = await axios.get<Dataset>(`${BACKEND_URL}/get_dataset`)
      setDataset(res.data)
      setShowDatasetModal(true)
    } catch (err: any) {
      console.error(err)
      setError(err.response?.data?.detail || 'Failed to fetch dataset.')
    } finally {
      setIsLoadingViewData(false)
    }
  }

  // --- Render (Unchanged) ---
  return (
    <>
      {/* Toast Notification */}
      {showToast && <div className="toast">Dataset ready!</div>}

      {/* Modals */}
      {showDatasetModal && dataset && (
        <DatasetModal dataset={dataset} onClose={() => setShowDatasetModal(false)} />
      )}
      {showGraphModal && (
         <GraphModal onClose={() => setShowGraphModal(false)} />
      )}

      {/* Main Page Content */}
      <div className="container">
        <header>
          <h1>GNN Fraud Ring Detection</h1>
          <p>Using GraphSAGE to identify coordinated fraudulent activity</p>
        </header>

        <main>
          {/* Error Display */}
          {error && (
            <div className="error">
              <strong>Error:</strong> {error}
            </div>
          )}

          {/* Control Panel */}
          <div className="button-grid">
            <button onClick={handleGenerateData} disabled={isLoadingData}>
              {isLoadingData ? 'Generating...' : '1. Generate Dataset'}
            </button>
            <button
              onClick={handleTrainModel}
              disabled={isLoadingModel || !datasetStats}
            >
              {isLoadingModel ? 'Training...' : '2. Train GNN Model'}
            </button>
          </div>

          {/* View Buttons */}
          <div className="view-button-container">
            <button
              className="view-button"
              onClick={handleViewData}
              disabled={!datasetStats || isLoadingViewData}
            >
              {isLoadingViewData ? 'Loading Data...' : 'View Dataset'}
            </button>
          </div>
          {/* --- vvv NEW GRAPH BUTTON vvv --- */}
          <div className="graph-button-container">
            <button
              className="graph-button"
              onClick={() => setShowGraphModal(true)}
              disabled={!modelMetrics} // Only enable after model is trained
            >
              View Graph
            </button>
          </div>
          {/* --- ^^^ NEW GRAPH BUTTON ^^^ --- */}


          {/* Results Display */}
          <div className="results-grid">
            {/* Dataset Stats */}
            <div className="card">
              <h2 className="card-title-1">Dataset Summary</h2>
              {datasetStats ? (
                <ul>
                  <li><span>Total Nodes (Users):</span> <span>{datasetStats.nodes}</span></li>
                  <li><span>Total Transactions (Edges):</span> <span>{datasetStats.transactions}</span></li>
                  <li><span>Fraudulent Nodes:</span> <span>{datasetStats.fraudulent_nodes}</span></li>
                </ul>
              ) : (
                <p>Click "Generate Dataset" to begin.</p>
              )}
            </div>

            {/* Model Metrics */}
            <div className="card">
              <h2 className="card-title-2">Model Performance</h2>
              {modelMetrics ? (
                <ul>
                  <li><span>Precision:</span> <span>{modelMetrics.precision.toFixed(4)}</span></li>
                  <li><span>Recall:</span> <span>{modelMetrics.recall.toFixed(4)}</span></li>
                  <li><span>F1-Score:</span> <span>{modelMetrics.f1_score.toFixed(4)}</span></li>
                  <li><span>Accuracy:</span> <span>{modelMetrics.accuracy.toFixed(4)}</span></li>
                  <li><span>AUC Score:</span> <span>{modelMetrics.auc.toFixed(4)}</span></li>
                  <li><span>Detected Fraud Rings:</span> <span>{modelMetrics.fraud_ring_count}</span></li>
                  <br/>
                  <li><span>True Positives (TP):</span> <span>{modelMetrics.confusion_matrix.tp}</span></li>
                  <li><span>False Positives (FP):</span> <span>{modelMetrics.confusion_matrix.fp}</span></li>
                  <li><span>True Negatives (TN):</span> <span>{modelMetrics.confusion_matrix.tn}</span></li>
                  <li><span>False Negatives (FN):</span> <span>{modelMetrics.confusion_matrix.fn}</span></li>
                </ul>
              ) : (
                <p>Click "Train GNN Model" to see results. </p>
              )}
            </div>
          </div>
        </main>
      </div>
    </>
  )
}

