"""
Document Processor Service
Handles parsing of various document formats
"""

import os
import io
import uuid
from typing import Dict, Any, Optional
import PyPDF2
import mammoth
from bs4 import BeautifulSoup
import logging

logger = logging.getLogger(__name__)

class DocumentProcessor:
    """Process various document formats and extract text"""
    
    async def process(self, content: str, document_type: str, metadata: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Process document content and extract structured data
        
        Args:
            content: Document text content
            document_type: Type of document (patent, material, solution, paper)
            metadata: Additional metadata
            
        Returns:
            Processed document data
        """
        try:
            # Generate document ID
            doc_id = str(uuid.uuid4())
            
            # Clean and normalize text
            cleaned_text = self._clean_text(content)
            
            # Extract structured data based on document type
            extracted_data = await self._extract_structured_data(cleaned_text, document_type)
            
            # Prepare metadata
            final_metadata = metadata or {}
            final_metadata.update({
                "document_type": document_type,
                "length": len(cleaned_text),
                "word_count": len(cleaned_text.split())
            })
            
            return {
                "id": doc_id,
                "text": cleaned_text,
                "extracted_data": extracted_data,
                "metadata": final_metadata
            }
        except Exception as e:
            logger.error(f"Document processing error: {e}")
            raise
    
    async def process_pdf(self, content: bytes) -> str:
        """
        Extract text from PDF content
        
        Args:
            content: PDF file content as bytes
            
        Returns:
            Extracted text
        """
        try:
            pdf_file = io.BytesIO(content)
            pdf_reader = PyPDF2.PdfReader(pdf_file)
            
            text = ""
            for page_num in range(len(pdf_reader.pages)):
                page = pdf_reader.pages[page_num]
                text += page.extract_text()
            
            return text
        except Exception as e:
            logger.error(f"PDF processing error: {e}")
            raise
    
    async def process_docx(self, content: bytes) -> str:
        """
        Extract text from DOCX content
        
        Args:
            content: DOCX file content as bytes
            
        Returns:
            Extracted text
        """
        try:
            result = mammoth.extract_raw_text(io.BytesIO(content))
            return result.value
        except Exception as e:
            logger.error(f"DOCX processing error: {e}")
            raise
    
    def _clean_text(self, text: str) -> str:
        """
        Clean and normalize text
        
        Args:
            text: Raw text
            
        Returns:
            Cleaned text
        """
        # Remove excessive whitespace
        text = ' '.join(text.split())
        
        # Remove special characters but keep punctuation
        text = ''.join(char for char in text if char.isprintable())
        
        # Normalize line breaks
        text = text.replace('\r\n', '\n').replace('\r', '\n')
        
        return text.strip()
    
    async def _extract_structured_data(self, text: str, document_type: str) -> Dict[str, Any]:
        """
        Extract structured data based on document type
        
        Args:
            text: Document text
            document_type: Type of document
            
        Returns:
            Extracted structured data
        """
        extracted = {}
        
        if document_type == "patent":
            # Extract patent-specific data
            extracted["claims"] = self._extract_patent_claims(text)
            extracted["abstract"] = self._extract_abstract(text)
            extracted["technical_field"] = self._extract_technical_field(text)
            
        elif document_type == "material":
            # Extract material-specific data
            extracted["properties"] = self._extract_material_properties(text)
            extracted["applications"] = self._extract_applications(text)
            
        elif document_type == "solution":
            # Extract solution-specific data
            extracted["problem_statement"] = self._extract_problem_statement(text)
            extracted["solution_approach"] = self._extract_solution_approach(text)
            
        elif document_type == "paper":
            # Extract research paper data
            extracted["abstract"] = self._extract_abstract(text)
            extracted["methodology"] = self._extract_methodology(text)
            extracted["conclusions"] = self._extract_conclusions(text)
        
        return extracted
    
    def _extract_patent_claims(self, text: str) -> list:
        """Extract patent claims from text"""
        claims = []
        
        # Look for claims section
        if "claims" in text.lower():
            # Simple extraction based on numbered claims
            lines = text.split('\n')
            for line in lines:
                if line.strip().startswith(('1.', '2.', '3.', '4.', '5.')):
                    claims.append(line.strip())
        
        return claims[:10]  # Return first 10 claims
    
    def _extract_abstract(self, text: str) -> str:
        """Extract abstract from document"""
        abstract = ""
        
        # Look for abstract section
        text_lower = text.lower()
        if "abstract" in text_lower:
            start_idx = text_lower.find("abstract")
            # Take next 500 characters as abstract
            abstract = text[start_idx:start_idx + 500].strip()
        
        return abstract
    
    def _extract_technical_field(self, text: str) -> str:
        """Extract technical field from patent"""
        field = ""
        
        text_lower = text.lower()
        if "technical field" in text_lower or "field of invention" in text_lower:
            start_idx = max(
                text_lower.find("technical field"),
                text_lower.find("field of invention")
            )
            field = text[start_idx:start_idx + 200].strip()
        
        return field
    
    def _extract_material_properties(self, text: str) -> Dict[str, Any]:
        """Extract material properties from text"""
        properties = {}
        
        # Look for common property keywords
        property_keywords = [
            "density", "strength", "temperature", "conductivity",
            "elasticity", "hardness", "melting point", "tensile"
        ]
        
        for keyword in property_keywords:
            if keyword in text.lower():
                # Simple extraction - find numbers near keywords
                properties[keyword] = "Found"  # Placeholder for actual extraction
        
        return properties
    
    def _extract_applications(self, text: str) -> list:
        """Extract applications from text"""
        applications = []
        
        text_lower = text.lower()
        if "application" in text_lower or "used in" in text_lower or "used for" in text_lower:
            # Simple extraction based on context
            sentences = text.split('.')
            for sentence in sentences:
                if any(phrase in sentence.lower() for phrase in ["application", "used in", "used for"]):
                    applications.append(sentence.strip())
        
        return applications[:5]  # Return first 5 applications
    
    def _extract_problem_statement(self, text: str) -> str:
        """Extract problem statement from solution document"""
        problem = ""
        
        text_lower = text.lower()
        if "problem" in text_lower or "challenge" in text_lower:
            start_idx = max(
                text_lower.find("problem") if "problem" in text_lower else 0,
                text_lower.find("challenge") if "challenge" in text_lower else 0
            )
            problem = text[start_idx:start_idx + 300].strip()
        
        return problem
    
    def _extract_solution_approach(self, text: str) -> str:
        """Extract solution approach from document"""
        solution = ""
        
        text_lower = text.lower()
        if "solution" in text_lower or "approach" in text_lower:
            start_idx = max(
                text_lower.find("solution") if "solution" in text_lower else 0,
                text_lower.find("approach") if "approach" in text_lower else 0
            )
            solution = text[start_idx:start_idx + 400].strip()
        
        return solution
    
    def _extract_methodology(self, text: str) -> str:
        """Extract methodology from research paper"""
        methodology = ""
        
        text_lower = text.lower()
        if "method" in text_lower or "methodology" in text_lower:
            start_idx = max(
                text_lower.find("method") if "method" in text_lower else 0,
                text_lower.find("methodology") if "methodology" in text_lower else 0
            )
            methodology = text[start_idx:start_idx + 500].strip()
        
        return methodology
    
    def _extract_conclusions(self, text: str) -> str:
        """Extract conclusions from research paper"""
        conclusions = ""
        
        text_lower = text.lower()
        if "conclusion" in text_lower or "summary" in text_lower:
            start_idx = max(
                text_lower.find("conclusion") if "conclusion" in text_lower else 0,
                text_lower.find("summary") if "summary" in text_lower else 0
            )
            conclusions = text[start_idx:start_idx + 400].strip()
        
        return conclusions