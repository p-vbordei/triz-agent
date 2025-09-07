"""
Knowledge Extractor Service
Extracts TRIZ-specific knowledge from text
"""

import re
import logging
from typing import Dict, Any, List, Optional

logger = logging.getLogger(__name__)

# TRIZ Principles keywords
TRIZ_PRINCIPLES_KEYWORDS = {
    1: ["segmentation", "divide", "modular", "fragment"],
    2: ["taking out", "separate", "remove", "extract"],
    3: ["local quality", "non-uniform", "optimize locally"],
    4: ["asymmetry", "asymmetrical", "irregular"],
    5: ["merging", "consolidation", "combine", "integrate"],
    6: ["universality", "multi-function", "universal"],
    7: ["nesting", "nested", "telescoping", "matryoshka"],
    8: ["anti-weight", "counterweight", "buoyancy", "levitation"],
    9: ["preliminary anti-action", "pre-stress", "pre-load"],
    10: ["preliminary action", "pre-arrange", "prepare in advance"],
    # Add more as needed
}

# Engineering parameters keywords
PARAMETER_KEYWORDS = {
    "weight": ["mass", "weight", "heavy", "light"],
    "length": ["length", "distance", "size", "dimension"],
    "area": ["area", "surface", "cross-section"],
    "volume": ["volume", "capacity", "space"],
    "speed": ["speed", "velocity", "rate", "fast", "slow"],
    "force": ["force", "strength", "pressure", "stress"],
    "temperature": ["temperature", "heat", "thermal", "cold", "hot"],
    "energy": ["energy", "power", "efficiency"],
    "reliability": ["reliability", "durability", "robust", "failure"],
    "productivity": ["productivity", "output", "throughput", "efficiency"]
}

class KnowledgeExtractor:
    """Extract TRIZ knowledge from text"""
    
    async def extract(self, text: str, extraction_type: str = "auto") -> Dict[str, Any]:
        """
        Extract TRIZ knowledge from text
        
        Args:
            text: Input text
            extraction_type: Type of extraction (auto, principles, parameters, contradictions, materials)
            
        Returns:
            Extracted knowledge
        """
        extracted = {}
        
        if extraction_type == "auto":
            # Automatically detect and extract all types
            extracted["principles"] = self._extract_principles(text)
            extracted["parameters"] = self._extract_parameters(text)
            extracted["contradictions"] = self._extract_contradictions(text)
            extracted["materials"] = self._extract_materials(text)
            extracted["innovations"] = self._extract_innovations(text)
        elif extraction_type == "principles":
            extracted = self._extract_principles(text)
        elif extraction_type == "parameters":
            extracted = self._extract_parameters(text)
        elif extraction_type == "contradictions":
            extracted = self._extract_contradictions(text)
        elif extraction_type == "materials":
            extracted = self._extract_materials(text)
        else:
            logger.warning(f"Unknown extraction type: {extraction_type}")
        
        return extracted
    
    def _extract_principles(self, text: str) -> Dict[str, Any]:
        """
        Extract TRIZ principles from text
        
        Args:
            text: Input text
            
        Returns:
            Detected principles
        """
        detected_principles = []
        text_lower = text.lower()
        
        for principle_id, keywords in TRIZ_PRINCIPLES_KEYWORDS.items():
            for keyword in keywords:
                if keyword in text_lower:
                    detected_principles.append({
                        "id": principle_id,
                        "keyword": keyword,
                        "context": self._get_context(text, keyword)
                    })
                    break
        
        return {
            "detected_principles": detected_principles,
            "count": len(detected_principles)
        }
    
    def _extract_parameters(self, text: str) -> Dict[str, Any]:
        """
        Extract engineering parameters from text
        
        Args:
            text: Input text
            
        Returns:
            Detected parameters
        """
        detected_parameters = []
        text_lower = text.lower()
        
        for parameter, keywords in PARAMETER_KEYWORDS.items():
            for keyword in keywords:
                if keyword in text_lower:
                    detected_parameters.append({
                        "parameter": parameter,
                        "keyword": keyword,
                        "context": self._get_context(text, keyword)
                    })
                    break
        
        # Extract numerical values
        numerical_values = self._extract_numerical_values(text)
        
        return {
            "detected_parameters": detected_parameters,
            "numerical_values": numerical_values,
            "count": len(detected_parameters)
        }
    
    def _extract_contradictions(self, text: str) -> Dict[str, Any]:
        """
        Extract contradictions from text
        
        Args:
            text: Input text
            
        Returns:
            Detected contradictions
        """
        contradictions = []
        
        # Look for contradiction patterns
        contradiction_patterns = [
            r"improve[s]?\s+(\w+)\s+but\s+(\w+)\s+worse",
            r"increase[s]?\s+(\w+)\s+while\s+(\w+)\s+decrease",
            r"trade-off between\s+(\w+)\s+and\s+(\w+)",
            r"conflict between\s+(\w+)\s+and\s+(\w+)",
            r"(\w+)\s+versus\s+(\w+)",
        ]
        
        for pattern in contradiction_patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                contradictions.append({
                    "type": "technical",
                    "improving": match.group(1) if match.lastindex >= 1 else "",
                    "worsening": match.group(2) if match.lastindex >= 2 else "",
                    "context": match.group(0)
                })
        
        # Look for physical contradictions
        physical_patterns = [
            r"should be\s+(\w+)\s+and\s+(\w+)",
            r"must be\s+both\s+(\w+)\s+and\s+(\w+)",
            r"needs to be\s+(\w+)\s+but also\s+(\w+)",
        ]
        
        for pattern in physical_patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                contradictions.append({
                    "type": "physical",
                    "state1": match.group(1) if match.lastindex >= 1 else "",
                    "state2": match.group(2) if match.lastindex >= 2 else "",
                    "context": match.group(0)
                })
        
        return {
            "contradictions": contradictions,
            "count": len(contradictions)
        }
    
    def _extract_materials(self, text: str) -> Dict[str, Any]:
        """
        Extract material information from text
        
        Args:
            text: Input text
            
        Returns:
            Detected materials
        """
        materials = []
        
        # Common material patterns
        material_patterns = [
            r"(carbon fiber|steel|aluminum|titanium|copper|plastic|polymer|composite|ceramic|glass)",
            r"(\w+\s+alloy)",
            r"(\w+\s+composite)",
        ]
        
        for pattern in material_patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                material_name = match.group(1)
                materials.append({
                    "name": material_name,
                    "context": self._get_context(text, material_name),
                    "properties": self._extract_material_properties_near(text, match.start())
                })
        
        # Remove duplicates
        unique_materials = []
        seen = set()
        for material in materials:
            if material["name"].lower() not in seen:
                seen.add(material["name"].lower())
                unique_materials.append(material)
        
        return {
            "materials": unique_materials,
            "count": len(unique_materials)
        }
    
    def _extract_innovations(self, text: str) -> Dict[str, Any]:
        """
        Extract innovation indicators from text
        
        Args:
            text: Input text
            
        Returns:
            Innovation indicators
        """
        innovations = []
        
        # Innovation keywords
        innovation_keywords = [
            "novel", "innovative", "breakthrough", "revolutionary",
            "new approach", "new method", "invention", "patent",
            "improvement", "enhancement", "optimization"
        ]
        
        text_lower = text.lower()
        for keyword in innovation_keywords:
            if keyword in text_lower:
                innovations.append({
                    "keyword": keyword,
                    "context": self._get_context(text, keyword)
                })
        
        return {
            "innovations": innovations,
            "count": len(innovations)
        }
    
    def _extract_numerical_values(self, text: str) -> List[Dict[str, Any]]:
        """
        Extract numerical values with units
        
        Args:
            text: Input text
            
        Returns:
            List of numerical values
        """
        values = []
        
        # Pattern for number + unit
        pattern = r"(\d+(?:\.\d+)?)\s*([a-zA-Z]+)"
        matches = re.finditer(pattern, text)
        
        for match in matches:
            values.append({
                "value": float(match.group(1)),
                "unit": match.group(2),
                "full": match.group(0)
            })
        
        return values[:20]  # Limit to 20 values
    
    def _extract_material_properties_near(self, text: str, position: int, window: int = 100) -> Dict[str, Any]:
        """
        Extract material properties near a position in text
        
        Args:
            text: Input text
            position: Position in text
            window: Search window size
            
        Returns:
            Extracted properties
        """
        properties = {}
        
        # Get text window around position
        start = max(0, position - window)
        end = min(len(text), position + window)
        context = text[start:end].lower()
        
        # Look for property keywords
        property_keywords = {
            "density": r"density[:\s]+(\d+(?:\.\d+)?)",
            "strength": r"strength[:\s]+(\d+(?:\.\d+)?)",
            "temperature": r"temperature[:\s]+(\d+(?:\.\d+)?)",
            "melting_point": r"melting point[:\s]+(\d+(?:\.\d+)?)",
        }
        
        for prop, pattern in property_keywords.items():
            match = re.search(pattern, context)
            if match:
                properties[prop] = match.group(1)
        
        return properties
    
    def _get_context(self, text: str, keyword: str, window: int = 50) -> str:
        """
        Get context around a keyword
        
        Args:
            text: Input text
            keyword: Keyword to find context for
            window: Context window size
            
        Returns:
            Context string
        """
        text_lower = text.lower()
        keyword_lower = keyword.lower()
        
        pos = text_lower.find(keyword_lower)
        if pos == -1:
            return ""
        
        start = max(0, pos - window)
        end = min(len(text), pos + len(keyword) + window)
        
        return text[start:end].strip()