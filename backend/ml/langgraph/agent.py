"""
LangGraph AI Agent for Groundwater Insights
Generates natural language recommendations using Gemini API

Flow: DataFetcher -> Analyzer -> Recommender -> Formatter
"""

import os
from typing import Dict, List, Any, TypedDict, Annotated
from datetime import datetime
import json

from langgraph.graph import Graph, StateGraph
from langgraph.graph.message import add_messages
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
import httpx

# Configuration
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:5000")


class WaterState(TypedDict):
    """State for the water insights agent"""
    state_code: str
    language: str
    water_data: Dict[str, Any]
    weather_data: Dict[str, Any]
    predictions: Dict[str, Any]
    analysis: str
    recommendations: List[str]
    final_insight: str
    messages: Annotated[list, add_messages]


def create_llm():
    """Create Gemini LLM instance"""
    return ChatGoogleGenerativeAI(
        model="gemini-3-flash-preview",
        google_api_key=GEMINI_API_KEY,
        temperature=0.7,
        max_output_tokens=2048
    )


async def fetch_water_data(state: WaterState) -> WaterState:
    """Node: Fetch water data from backend"""
    state_code = state["state_code"]
    
    async with httpx.AsyncClient() as client:
        try:
            # Fetch water data via GraphQL
            response = await client.post(
                f"{BACKEND_URL}/graphql",
                json={
                    "query": """
                        query GetStateStats($stateCode: String!) {
                            stateStats(stateCode: $stateCode) {
                                stateCode
                                totalStations
                                criticalStations
                                averageLevel
                                trend
                                lastUpdated
                            }
                        }
                    """,
                    "variables": {"stateCode": state_code}
                }
            )
            
            data = response.json()
            state["water_data"] = data.get("data", {}).get("stateStats", {})
            
        except Exception as e:
            state["water_data"] = {"error": str(e)}
    
    return state


async def fetch_weather_data(state: WaterState) -> WaterState:
    """Node: Fetch weather data from NASA via backend"""
    # Get centroid coordinates for state
    state_coords = {
        "PUNJAB": (31.1471, 75.3412),
        "RAJASTHAN": (26.9124, 75.7873),
        "HARYANA": (29.0588, 76.0856),
        "UTTAR PRADESH": (26.8467, 80.9462),
        "MAHARASHTRA": (19.7515, 75.7139),
        "GUJARAT": (22.2587, 71.1924),
        "KARNATAKA": (15.3173, 75.7139),
        "TAMIL NADU": (11.1271, 78.6569)
    }
    
    coords = state_coords.get(state["state_code"], (20.5937, 78.9629))  # Default: India center
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{BACKEND_URL}/graphql",
                json={
                    "query": """
                        query GetWeather($lat: Float!, $lon: Float!, $days: Int!) {
                            weather(latitude: $lat, longitude: $lon, days: $days) {
                                date
                                precipitation
                                temperature
                                humidity
                            }
                        }
                    """,
                    "variables": {
                        "lat": coords[0],
                        "lon": coords[1],
                        "days": 30
                    }
                }
            )
            
            data = response.json()
            weather_list = data.get("data", {}).get("weather", [])
            
            # Calculate summary
            if weather_list:
                total_rain = sum(w.get("precipitation", 0) for w in weather_list)
                avg_temp = sum(w.get("temperature", 0) for w in weather_list) / len(weather_list)
                
                state["weather_data"] = {
                    "total_rainfall_mm": round(total_rain, 2),
                    "avg_temperature_c": round(avg_temp, 1),
                    "days_analyzed": len(weather_list)
                }
            else:
                state["weather_data"] = {}
                
        except Exception as e:
            state["weather_data"] = {"error": str(e)}
    
    return state


def analyze_data(state: WaterState) -> WaterState:
    """Node: Analyze water and weather data"""
    water_data = state.get("water_data", {})
    weather_data = state.get("weather_data", {})
    
    analysis_points = []
    
    # Water level analysis
    total_stations = water_data.get("totalStations", 0)
    critical_stations = water_data.get("criticalStations", 0)
    avg_level = water_data.get("averageLevel", 0)
    trend = water_data.get("trend", "UNKNOWN")
    
    if total_stations > 0:
        critical_pct = (critical_stations / total_stations) * 100
        analysis_points.append(f"Out of {total_stations} stations, {critical_pct:.1f}% are at critical levels")
    
    if avg_level:
        if avg_level < -15:
            analysis_points.append(f"Average water level is severely low at {avg_level}m below ground")
        elif avg_level < -10:
            analysis_points.append(f"Average water level is concerning at {avg_level}m below ground")
        else:
            analysis_points.append(f"Average water level is {avg_level}m below ground")
    
    analysis_points.append(f"Current trend: {trend.replace('_', ' ').title()}")
    
    # Weather analysis
    rainfall = weather_data.get("total_rainfall_mm", 0)
    if rainfall < 50:
        analysis_points.append(f"Low rainfall ({rainfall}mm in last 30 days) - recharge may be limited")
    elif rainfall > 200:
        analysis_points.append(f"Good rainfall ({rainfall}mm) - groundwater recharge expected")
    
    state["analysis"] = "\n".join(f"• {point}" for point in analysis_points)
    
    return state


def generate_recommendations(state: WaterState) -> WaterState:
    """Node: Generate AI-powered recommendations using Gemini"""
    llm = create_llm()
    
    language_names = {
        "en": "English",
        "hi": "Hindi",
        "ta": "Tamil",
        "te": "Telugu",
        "kn": "Kannada",
        "ml": "Malayalam"
    }
    
    language = language_names.get(state["language"], "English")
    
    prompt = f"""You are an expert water resource advisor for farmers in India.

Based on this groundwater analysis for {state['state_code']}:
{state['analysis']}

Weather summary: {json.dumps(state.get('weather_data', {}))}

Generate 5 specific, actionable recommendations for farmers.
Respond in {language}.
Keep language simple and practical.
Focus on:
1. Irrigation timing
2. Water conservation
3. Crop selection
4. Rainwater harvesting
5. Community action

Format as a numbered list."""

    try:
        response = llm.invoke([HumanMessage(content=prompt)])
        content = response.content
        
        # Parse recommendations
        recommendations = []
        for line in content.split("\n"):
            line = line.strip()
            if line and (line[0].isdigit() or line.startswith("-") or line.startswith("•")):
                # Clean up the line
                cleaned = line.lstrip("0123456789.-•) ").strip()
                if cleaned:
                    recommendations.append(cleaned)
        
        state["recommendations"] = recommendations[:5]
        
    except Exception as e:
        state["recommendations"] = [
            "Monitor water levels regularly",
            "Use drip irrigation where possible",
            "Reduce pumping during peak hours",
            "Consider rainwater harvesting",
            "Follow seasonal crop rotation"
        ]
    
    return state


def format_insight(state: WaterState) -> WaterState:
    """Node: Format final insight for user"""
    llm = create_llm()
    
    language_names = {
        "en": "English",
        "hi": "Hindi",
        "ta": "Tamil",
        "te": "Telugu"
    }
    language = language_names.get(state["language"], "English")
    
    prompt = f"""Create a comprehensive but concise water management report for {state['state_code']}.

Analysis:
{state['analysis']}

Recommendations:
{chr(10).join(f'• {r}' for r in state['recommendations'])}

Respond in {language}.
Include:
1. Brief summary (2-3 sentences)
2. Risk assessment (LOW/MODERATE/HIGH/CRITICAL)
3. Key action items
4. Outlook for next month

Keep it under 300 words, suitable for mobile display."""

    try:
        response = llm.invoke([HumanMessage(content=prompt)])
        state["final_insight"] = response.content
        
    except Exception as e:
        # Fallback
        state["final_insight"] = f"""
Water Management Report - {state['state_code']}

{state['analysis']}

Recommendations:
{chr(10).join(f'• {r}' for r in state['recommendations'])}

Stay informed and conserve water for a sustainable future.
"""
    
    return state


def create_insight_agent() -> Graph:
    """Create the LangGraph agent for water insights"""
    
    # Define the state graph
    workflow = StateGraph(WaterState)
    
    # Add nodes
    workflow.add_node("fetch_water", fetch_water_data)
    workflow.add_node("fetch_weather", fetch_weather_data)
    workflow.add_node("analyze", analyze_data)
    workflow.add_node("recommend", generate_recommendations)
    workflow.add_node("format", format_insight)
    
    # Define edges
    workflow.set_entry_point("fetch_water")
    workflow.add_edge("fetch_water", "fetch_weather")
    workflow.add_edge("fetch_weather", "analyze")
    workflow.add_edge("analyze", "recommend")
    workflow.add_edge("recommend", "format")
    workflow.set_finish_point("format")
    
    return workflow.compile()


async def generate_insight(state_code: str, language: str = "en") -> Dict[str, Any]:
    """
    Main entry point: Generate water management insight for a state
    
    Args:
        state_code: Indian state code (e.g., "PUNJAB", "RAJASTHAN")
        language: Language code (en, hi, ta, te, kn, ml)
    
    Returns:
        Dict with insight, recommendations, and metadata
    """
    agent = create_insight_agent()
    
    initial_state: WaterState = {
        "state_code": state_code.upper(),
        "language": language,
        "water_data": {},
        "weather_data": {},
        "predictions": {},
        "analysis": "",
        "recommendations": [],
        "final_insight": "",
        "messages": []
    }
    
    # Run the agent
    final_state = await agent.ainvoke(initial_state)
    
    return {
        "stateCode": final_state["state_code"],
        "content": final_state["final_insight"],
        "summary": final_state["analysis"],
        "recommendations": final_state["recommendations"],
        "riskLevel": determine_risk_level(final_state),
        "generatedAt": datetime.now().isoformat(),
        "language": language
    }


def determine_risk_level(state: WaterState) -> str:
    """Determine risk level based on analysis"""
    water_data = state.get("water_data", {})
    
    total = water_data.get("totalStations", 1)
    critical = water_data.get("criticalStations", 0)
    avg_level = water_data.get("averageLevel", -5)
    
    critical_pct = (critical / total) * 100 if total > 0 else 0
    
    if critical_pct > 50 or avg_level < -20:
        return "CRITICAL"
    elif critical_pct > 30 or avg_level < -15:
        return "HIGH"
    elif critical_pct > 15 or avg_level < -10:
        return "MODERATE"
    else:
        return "LOW"


if __name__ == "__main__":
    import asyncio
    
    async def test():
        result = await generate_insight("PUNJAB", "en")
        print(json.dumps(result, indent=2, ensure_ascii=False))
    
    asyncio.run(test())
